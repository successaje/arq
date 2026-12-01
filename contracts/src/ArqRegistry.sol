// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IQorePQC} from "./interfaces/IQorePQC.sol";
import {ArqStatements} from "./ArqStatements.sol";

/// @title ArqRegistry
/// @notice Post-quantum witness records for DKIM-signed email, and ML-DSA-bound
///         encryption keys for Arq vaults.
///
/// A witness record says: "account W, holding a possession-proven ML-DSA-87 key,
/// attested at time T that it held an email whose DKIM signature commits to C,
/// signed under the DKIM key K for selector S." The registry never sees the email.
/// It checks W's ML-DSA-87 signature over a canonical statement with the pqcVerify
/// precompile, against the key the chain has registered for msg.sender. No
/// classical key can create, alter or replay a record.
///
/// After Q-Day anyone can forge a "valid" RSA DKIM signature for any domain. A
/// forgery carries a signature that was never witnessed, so a verifier who trusts
/// only witnesses older than their own cutoff (isWitnessedBefore) rejects it.
///
/// Invariants
///  - I1  A commitment is witnessed at most once; the first witness never changes.
///  - I2  Every record and vault key was authorised by the ML-DSA-87 key that
///        pqcKeyStatus reports for msg.sender (registered, algorithm 1, possession proven).
///  - I3  nonces[a] only increases, by exactly one per accepted statement, so a
///        signed statement is usable once.
///  - I4  Statements bind chainId (QoreSign domain) and address(this), so they cannot
///        be replayed on another chain, another deployment, or as a transaction.
///  - I5  A key sighting's first-seen block/time never changes.
contract ArqRegistry {
    address internal constant PQC_VERIFY = 0x0000000000000000000000000000000000000a01;
    address internal constant PQC_KEY_STATUS = 0x0000000000000000000000000000000000000a02;
    uint8 internal constant ALGORITHM_ML_DSA_87 = 1;
    uint256 public constant ML_KEM_1024_PUBLIC_KEY_LENGTH = 1568;

    struct Witness {
        address witness;
        uint64 blockNumber;
        uint64 timestamp;
        bytes32 dkimKeyHash;
        bytes32 selectorHash;
    }

    struct KeySighting {
        address firstWitness;
        uint64 firstSeenBlock;
        uint64 firstSeenTime;
    }

    /// @notice Cosmos chain id the statements are bound to, e.g. "qorechain-diana".
    string public chainId;

    /// @notice First witness of each commitment (I1).
    mapping(bytes32 commitment => Witness) public witnesses;

    /// @notice Public archive: when each DKIM key was first witnessed for a selector (I5).
    mapping(bytes32 selectorHash => mapping(bytes32 dkimKeyHash => KeySighting)) public keySightings;

    /// @notice sha256 of the ML-KEM-1024 key each account published for its Arq vault.
    ///         The full key is in the VaultKeyPublished event.
    mapping(address account => bytes32) public vaultKeyHash;

    /// @notice Per-account statement counter (I3).
    mapping(address account => uint256) public nonces;

    event Witnessed(
        bytes32 indexed commitment,
        address indexed witness,
        bytes32 indexed dkimKeyHash,
        bytes32 selectorHash,
        uint256 nonce
    );
    event KeySighted(bytes32 indexed selectorHash, bytes32 indexed dkimKeyHash, address indexed witness);
    event VaultKeyPublished(address indexed account, bytes32 indexed keyHash, bytes mlkemPublicKey, uint256 nonce);

    error PrecompileInactive();
    error PqcKeyNotUsable(address account);
    error BadSignature();
    error AlreadyWitnessed(bytes32 commitment);
    error ZeroValue();
    error BadKeyLength(uint256 length);

    constructor(string memory chainId_) {
        chainId = chainId_;
    }

    // ------------------------------------------------------------------ write

    /// @notice Record a witness for `commitment`, authorised by msg.sender's ML-DSA-87
    ///         signature over witnessSignedBytes(msg.sender, …, nonces[msg.sender]).
    function witness(bytes32 commitment, bytes32 dkimKeyHash, bytes32 selectorHash, bytes calldata mldsaSignature)
        external
    {
        if (commitment == bytes32(0) || dkimKeyHash == bytes32(0) || selectorHash == bytes32(0)) revert ZeroValue();
        if (witnesses[commitment].witness != address(0)) revert AlreadyWitnessed(commitment);

        uint256 nonce = nonces[msg.sender];
        _authorize(
            ArqStatements.witness(address(this), msg.sender, commitment, dkimKeyHash, selectorHash, nonce),
            mldsaSignature
        );

        witnesses[commitment] = Witness({
            witness: msg.sender,
            blockNumber: uint64(block.number),
            timestamp: uint64(block.timestamp),
            dkimKeyHash: dkimKeyHash,
            selectorHash: selectorHash
        });
        emit Witnessed(commitment, msg.sender, dkimKeyHash, selectorHash, nonce);

        KeySighting storage s = keySightings[selectorHash][dkimKeyHash];
        if (s.firstWitness == address(0)) {
            s.firstWitness = msg.sender;
            s.firstSeenBlock = uint64(block.number);
            s.firstSeenTime = uint64(block.timestamp);
            emit KeySighted(selectorHash, dkimKeyHash, msg.sender);
        }
    }

    /// @notice Bind an ML-KEM-1024 encryption key to msg.sender with its ML-DSA-87
    ///         key, so others can seal evidence to this account's Arq vault.
    ///         Publishing again replaces the binding.
    function publishVaultKey(bytes calldata mlkemPublicKey, bytes calldata mldsaSignature) external {
        if (mlkemPublicKey.length != ML_KEM_1024_PUBLIC_KEY_LENGTH) revert BadKeyLength(mlkemPublicKey.length);
        bytes32 keyHash = sha256(mlkemPublicKey);
        uint256 nonce = nonces[msg.sender];
        _authorize(ArqStatements.vaultKey(address(this), msg.sender, keyHash, nonce), mldsaSignature);
        vaultKeyHash[msg.sender] = keyHash;
        emit VaultKeyPublished(msg.sender, keyHash, mlkemPublicKey, nonce);
    }

    // ------------------------------------------------------------------- read

    /// @notice True when `commitment` was witnessed at or before `cutoffTime` (unix seconds).
    ///         The verifier picks the cutoff, e.g. "the day I stopped trusting RSA-2048".
    function isWitnessedBefore(bytes32 commitment, uint64 cutoffTime) external view returns (bool) {
        Witness storage w = witnesses[commitment];
        return w.witness != address(0) && w.timestamp <= cutoffTime;
    }

    /// @notice Exact bytes the ML-DSA-87 key signs for a witness. Clients can eth_call this.
    function witnessSignedBytes(
        address witness_,
        bytes32 commitment,
        bytes32 dkimKeyHash,
        bytes32 selectorHash,
        uint256 nonce
    ) external view returns (bytes memory) {
        return _signedBytes(
            ArqStatements.witness(address(this), witness_, commitment, dkimKeyHash, selectorHash, nonce)
        );
    }

    /// @notice Exact bytes the ML-DSA-87 key signs to publish a vault key.
    function vaultKeySignedBytes(address account, bytes32 keyHash, uint256 nonce) external view returns (bytes memory) {
        return _signedBytes(ArqStatements.vaultKey(address(this), account, keyHash, nonce));
    }

    // --------------------------------------------------------------- internal

    /// @dev Checks msg.sender's ML-DSA-87 signature over `data` and consumes its nonce (I2, I3).
    function _authorize(bytes memory data, bytes calldata mldsaSignature) internal {
        bytes memory pubkey = _usablePqcKey(msg.sender);
        if (!_verify(pubkey, mldsaSignature, _signedBytes(data))) revert BadSignature();
        nonces[msg.sender] += 1;
    }

    /// @dev QoreSign message format (QoreX signArbitrary): "qorechain-msg-v1|" + chainId + "|" + data (I4).
    function _signedBytes(bytes memory data) internal view returns (bytes memory) {
        return abi.encodePacked(ArqStatements.MESSAGE_DOMAIN, chainId, "|", data);
    }

    function _usablePqcKey(address account) internal view returns (bytes memory pubkey) {
        (bool ok, bytes memory ret) =
            PQC_KEY_STATUS.staticcall(abi.encodeWithSelector(IQorePQC.pqcKeyStatus.selector, account));
        // An inactive precompile returns success with empty data. Four head words = 128 bytes minimum.
        if (!ok || ret.length < 128) revert PrecompileInactive();
        (bool registered, uint8 algorithmId, bytes memory key, bool possessionProven) =
            abi.decode(ret, (bool, uint8, bytes, bool));
        if (!registered || !possessionProven || algorithmId != ALGORITHM_ML_DSA_87 || key.length == 0) {
            revert PqcKeyNotUsable(account);
        }
        return key;
    }

    function _verify(bytes memory pubkey, bytes calldata signature, bytes memory message) internal view returns (bool) {
        (bool ok, bytes memory ret) =
            PQC_VERIFY.staticcall(abi.encodeWithSelector(IQorePQC.pqcVerify.selector, pubkey, signature, message));
        if (!ok || ret.length < 32) revert PrecompileInactive();
        return abi.decode(ret, (bool));
    }
}
