// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice QoreChain PQC precompiles (active on the qorechain-diana testnet,
///         not yet on mainnet). Source: docs.qorechain.io/developer-guide/evm-precompiles
///         - pqcVerify     at 0x0000000000000000000000000000000000000a01 (~85-90k gas for ML-DSA-87)
///         - pqcKeyStatus  at 0x0000000000000000000000000000000000000a02 (2,500 gas)
///         An inactive precompile address returns success with EMPTY data, so callers
///         must check the return length (see ArqRegistry._keyStatus / _verify).
interface IQorePQC {
    /// @param pubkey    2592-byte ML-DSA-87 public key
    /// @param signature 4627-byte ML-DSA-87 signature
    /// @param message   the exact signed bytes
    function pqcVerify(bytes calldata pubkey, bytes calldata signature, bytes calldata message)
        external
        view
        returns (bool valid);

    /// @return registered        a PQC key is registered for `account`
    /// @return algorithmId       1 = ML-DSA-87
    /// @return pubkey            the registered public key (empty if none)
    /// @return possessionProven  the key was registered with a verified proof of possession
    function pqcKeyStatus(address account)
        external
        view
        returns (bool registered, uint8 algorithmId, bytes memory pubkey, bool possessionProven);
}
