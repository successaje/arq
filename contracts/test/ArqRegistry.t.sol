// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {ArqRegistry} from "../src/ArqRegistry.sol";
import {MockPQC} from "./mocks/MockPQC.sol";

contract ArqRegistryTest is Test {
    address internal constant PQC_VERIFY = 0x0000000000000000000000000000000000000a01;
    address internal constant PQC_KEY_STATUS = 0x0000000000000000000000000000000000000a02;
    /// Fixed address so the golden vectors (shared with packages/core) are stable.
    address internal constant REGISTRY = 0x0000000000000000000000000000000000000a9c;
    string internal constant CHAIN_ID = "qorechain-diana";

    ArqRegistry internal registry;
    MockPQC internal keyStatus; // the mock as seen at 0x…0a02
    MockPQC internal verifier; // the mock as seen at 0x…0a01

    address internal alice = makeAddr("alice");
    address internal mallory = makeAddr("mallory");
    bytes internal alicePub = hex"a11ce0000000000000000000000000000000000000000000000000000000000000";

    bytes32 internal constant COMMITMENT = keccak256("commitment");
    bytes32 internal constant DKIM_KEY = keccak256("dkim-key");
    bytes32 internal constant SELECTOR = keccak256("s1._domainkey.example.com");

    event Witnessed(
        bytes32 indexed commitment,
        address indexed witness,
        bytes32 indexed dkimKeyHash,
        bytes32 selectorHash,
        uint256 nonce
    );
    event VaultKeyPublished(address indexed account, bytes32 indexed keyHash, bytes mlkemPublicKey, uint256 nonce);

    function setUp() public {
        bytes memory code = address(new MockPQC()).code;
        vm.etch(PQC_VERIFY, code);
        vm.etch(PQC_KEY_STATUS, code);
        keyStatus = MockPQC(PQC_KEY_STATUS);
        verifier = MockPQC(PQC_VERIFY);
        keyStatus.setStatus(alice, true, 1, alicePub, true);
        deployCodeTo("ArqRegistry.sol:ArqRegistry", abi.encode(CHAIN_ID), REGISTRY);
        registry = ArqRegistry(REGISTRY);
    }

    function _witnessSig(ArqRegistry r, address who, bytes memory pub, bytes32 commitment, uint256 nonce)
        internal
        view
        returns (bytes memory)
    {
        bytes memory message = r.witnessSignedBytes(who, commitment, DKIM_KEY, SELECTOR, nonce);
        return abi.encodePacked(verifier.mockSign(pub, message));
    }

    function _vaultSig(address who, bytes memory pub, bytes memory kemKey, uint256 nonce)
        internal
        view
        returns (bytes memory)
    {
        bytes memory message = registry.vaultKeySignedBytes(who, sha256(kemKey), nonce);
        return abi.encodePacked(verifier.mockSign(pub, message));
    }

    function _kemKey(bytes1 fill) internal pure returns (bytes memory key) {
        key = new bytes(1568);
        for (uint256 i = 0; i < key.length; i++) {
            key[i] = fill;
        }
    }

    // ------------------------------------------------------------ statements

    /// Golden vectors shared with packages/core/test/statement.test.ts. Change both or neither.
    function test_WitnessStatementGoldenVector() public view {
        bytes memory got = registry.witnessSignedBytes(
            0x00000000000000000000000000000000000A11cE,
            0x1111111111111111111111111111111111111111111111111111111111111111,
            0x2222222222222222222222222222222222222222222222222222222222222222,
            0x3333333333333333333333333333333333333333333333333333333333333333,
            7
        );
        assertEq(
            string(got),
            "qorechain-msg-v1|qorechain-diana|arq-v1|registry=0x0000000000000000000000000000000000000a9c"
            "|witness=0x00000000000000000000000000000000000a11ce"
            "|commitment=0x1111111111111111111111111111111111111111111111111111111111111111"
            "|dkimKey=0x2222222222222222222222222222222222222222222222222222222222222222"
            "|selector=0x3333333333333333333333333333333333333333333333333333333333333333|nonce=7"
        );
    }

    function test_VaultKeyStatementGoldenVector() public view {
        bytes memory got = registry.vaultKeySignedBytes(
            0x00000000000000000000000000000000000A11cE,
            0x4444444444444444444444444444444444444444444444444444444444444444,
            0
        );
        assertEq(
            string(got),
            "qorechain-msg-v1|qorechain-diana|arq-vault-v1|registry=0x0000000000000000000000000000000000000a9c"
            "|account=0x00000000000000000000000000000000000a11ce"
            "|kem=0x4444444444444444444444444444444444444444444444444444444444444444|nonce=0"
        );
    }

    // ---------------------------------------------------------------- witness

    function test_Witness_RecordsAndEmits() public {
        bytes memory sig = _witnessSig(registry, alice, alicePub, COMMITMENT, 0);
        vm.expectEmit(address(registry));
        emit Witnessed(COMMITMENT, alice, DKIM_KEY, SELECTOR, 0);
        vm.prank(alice);
        registry.witness(COMMITMENT, DKIM_KEY, SELECTOR, sig);

        (address w, uint64 blockNumber, uint64 ts, bytes32 keyHash, bytes32 sel) = registry.witnesses(COMMITMENT);
        assertEq(w, alice);
        assertEq(blockNumber, block.number);
        assertEq(ts, block.timestamp);
        assertEq(keyHash, DKIM_KEY);
        assertEq(sel, SELECTOR);
        assertEq(registry.nonces(alice), 1);

        (address first, uint64 firstBlock,) = registry.keySightings(SELECTOR, DKIM_KEY);
        assertEq(first, alice);
        assertEq(firstBlock, block.number);
    }

    function test_Witness_FirstWitnessWins() public {
        bytes memory sig1 = _witnessSig(registry, alice, alicePub, COMMITMENT, 0); // sign before prank: it makes calls
        vm.prank(alice);
        registry.witness(COMMITMENT, DKIM_KEY, SELECTOR, sig1);
        bytes memory sig2 = _witnessSig(registry, alice, alicePub, COMMITMENT, 1);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(ArqRegistry.AlreadyWitnessed.selector, COMMITMENT));
        registry.witness(COMMITMENT, DKIM_KEY, SELECTOR, sig2);
    }

    function test_Witness_KeySightingKeepsFirstSeen() public {
        bytes memory sig1 = _witnessSig(registry, alice, alicePub, COMMITMENT, 0);
        vm.prank(alice);
        registry.witness(COMMITMENT, DKIM_KEY, SELECTOR, sig1);
        (, uint64 firstBlock, uint64 firstTime) = registry.keySightings(SELECTOR, DKIM_KEY);

        vm.roll(block.number + 10);
        vm.warp(block.timestamp + 100);
        bytes32 other = keccak256("another email, same key");
        bytes memory sig2 = _witnessSig(registry, alice, alicePub, other, 1);
        vm.prank(alice);
        registry.witness(other, DKIM_KEY, SELECTOR, sig2);

        (, uint64 blockAfter, uint64 timeAfter) = registry.keySightings(SELECTOR, DKIM_KEY);
        assertEq(blockAfter, firstBlock);
        assertEq(timeAfter, firstTime);
    }

    function test_Witness_RevertsWithoutRegisteredKey() public {
        vm.prank(mallory);
        vm.expectRevert(abi.encodeWithSelector(ArqRegistry.PqcKeyNotUsable.selector, mallory));
        registry.witness(COMMITMENT, DKIM_KEY, SELECTOR, hex"00");
    }

    function test_Witness_RevertsWithoutPossessionProof() public {
        keyStatus.setStatus(alice, true, 1, alicePub, false);
        bytes memory sig = _witnessSig(registry, alice, alicePub, COMMITMENT, 0);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(ArqRegistry.PqcKeyNotUsable.selector, alice));
        registry.witness(COMMITMENT, DKIM_KEY, SELECTOR, sig);
    }

    function test_Witness_RevertsOnWrongAlgorithm() public {
        keyStatus.setStatus(alice, true, 9, alicePub, true);
        bytes memory sig = _witnessSig(registry, alice, alicePub, COMMITMENT, 0);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(ArqRegistry.PqcKeyNotUsable.selector, alice));
        registry.witness(COMMITMENT, DKIM_KEY, SELECTOR, sig);
    }

    /// The classical-key thief: holds alice's ECDSA key, so can send transactions as alice,
    /// but cannot produce alice's ML-DSA-87 signature.
    function test_Witness_ClassicalKeyAloneCannotWitness() public {
        bytes memory forged = abi.encodePacked(keccak256("not alice's ML-DSA key"));
        vm.prank(alice);
        vm.expectRevert(ArqRegistry.BadSignature.selector);
        registry.witness(COMMITMENT, DKIM_KEY, SELECTOR, forged);
    }

    function test_Witness_SignatureIsBoundToNonce() public {
        bytes memory staleNonce = _witnessSig(registry, alice, alicePub, COMMITMENT, 5);
        vm.prank(alice);
        vm.expectRevert(ArqRegistry.BadSignature.selector);
        registry.witness(COMMITMENT, DKIM_KEY, SELECTOR, staleNonce);
    }

    function test_Witness_SignatureIsBoundToDeployment() public {
        ArqRegistry other = new ArqRegistry(CHAIN_ID);
        bytes memory sigForOther = _witnessSig(other, alice, alicePub, COMMITMENT, 0);
        vm.prank(alice);
        vm.expectRevert(ArqRegistry.BadSignature.selector);
        registry.witness(COMMITMENT, DKIM_KEY, SELECTOR, sigForOther);
    }

    function test_Witness_SignatureIsBoundToChain() public {
        ArqRegistry mainnet = new ArqRegistry("qorechain-vladi");
        bytes memory sigForDiana = _witnessSig(registry, alice, alicePub, COMMITMENT, 0);
        vm.prank(alice);
        vm.expectRevert(ArqRegistry.BadSignature.selector);
        mainnet.witness(COMMITMENT, DKIM_KEY, SELECTOR, sigForDiana);
    }

    function test_Witness_RevertsWhenPrecompileInactive() public {
        vm.etch(PQC_KEY_STATUS, "");
        vm.prank(alice);
        vm.expectRevert(ArqRegistry.PrecompileInactive.selector);
        registry.witness(COMMITMENT, DKIM_KEY, SELECTOR, hex"00");
    }

    function test_Witness_RevertsOnZeroValues() public {
        vm.startPrank(alice);
        vm.expectRevert(ArqRegistry.ZeroValue.selector);
        registry.witness(bytes32(0), DKIM_KEY, SELECTOR, hex"00");
        vm.expectRevert(ArqRegistry.ZeroValue.selector);
        registry.witness(COMMITMENT, bytes32(0), SELECTOR, hex"00");
        vm.expectRevert(ArqRegistry.ZeroValue.selector);
        registry.witness(COMMITMENT, DKIM_KEY, bytes32(0), hex"00");
        vm.stopPrank();
    }

    function testFuzz_SignatureForOneCommitmentCannotWitnessAnother(bytes32 other) public {
        vm.assume(other != COMMITMENT && other != bytes32(0));
        bytes memory sig = _witnessSig(registry, alice, alicePub, COMMITMENT, 0);
        vm.prank(alice);
        vm.expectRevert(ArqRegistry.BadSignature.selector);
        registry.witness(other, DKIM_KEY, SELECTOR, sig);
    }

    function testFuzz_NonceIncreasesByOnePerWitness(uint8 count) public {
        count = uint8(bound(count, 1, 20));
        for (uint256 i = 0; i < count; i++) {
            bytes32 c = keccak256(abi.encode(i));
            bytes memory sig = _witnessSig(registry, alice, alicePub, c, i);
            vm.prank(alice);
            registry.witness(c, DKIM_KEY, SELECTOR, sig);
            assertEq(registry.nonces(alice), i + 1);
        }
    }

    // -------------------------------------------------------------- vault key

    function test_PublishVaultKey_StoresHashAndEmitsKey() public {
        bytes memory kem = _kemKey(0x42);
        bytes memory sig = _vaultSig(alice, alicePub, kem, 0);
        vm.expectEmit(address(registry));
        emit VaultKeyPublished(alice, sha256(kem), kem, 0);
        vm.prank(alice);
        registry.publishVaultKey(kem, sig);
        assertEq(registry.vaultKeyHash(alice), sha256(kem));
        assertEq(registry.nonces(alice), 1);
    }

    function test_PublishVaultKey_ReplacesBinding() public {
        bytes memory first = _kemKey(0x01);
        bytes memory sig1 = _vaultSig(alice, alicePub, first, 0);
        vm.prank(alice);
        registry.publishVaultKey(first, sig1);
        bytes memory second = _kemKey(0x02);
        bytes memory sig2 = _vaultSig(alice, alicePub, second, 1);
        vm.prank(alice);
        registry.publishVaultKey(second, sig2);
        assertEq(registry.vaultKeyHash(alice), sha256(second));
    }

    function test_PublishVaultKey_RevertsOnWrongLength() public {
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(ArqRegistry.BadKeyLength.selector, 32));
        registry.publishVaultKey(new bytes(32), hex"00");
    }

    function test_PublishVaultKey_RevertsOnSignatureForAnotherKey() public {
        bytes memory sig = _vaultSig(alice, alicePub, _kemKey(0x01), 0);
        vm.prank(alice);
        vm.expectRevert(ArqRegistry.BadSignature.selector);
        registry.publishVaultKey(_kemKey(0x02), sig);
    }

    function test_NonceIsSharedAcrossStatementKinds() public {
        bytes memory kem = _kemKey(0x42);
        bytes memory vaultSig = _vaultSig(alice, alicePub, kem, 0);
        vm.prank(alice);
        registry.publishVaultKey(kem, vaultSig);
        // The witness must now sign nonce 1; a nonce-0 witness signature is stale.
        bytes memory stale = _witnessSig(registry, alice, alicePub, COMMITMENT, 0);
        vm.prank(alice);
        vm.expectRevert(ArqRegistry.BadSignature.selector);
        registry.witness(COMMITMENT, DKIM_KEY, SELECTOR, stale);
        bytes memory fresh = _witnessSig(registry, alice, alicePub, COMMITMENT, 1);
        vm.prank(alice);
        registry.witness(COMMITMENT, DKIM_KEY, SELECTOR, fresh);
    }

    // ----------------------------------------------------------------- cutoff

    function test_IsWitnessedBefore_UsesVerifierCutoff() public {
        vm.warp(1_800_000_000);
        bytes memory sig = _witnessSig(registry, alice, alicePub, COMMITMENT, 0);
        vm.prank(alice);
        registry.witness(COMMITMENT, DKIM_KEY, SELECTOR, sig);

        assertTrue(registry.isWitnessedBefore(COMMITMENT, 1_800_000_000));
        assertTrue(registry.isWitnessedBefore(COMMITMENT, 2_000_000_000));
        assertFalse(registry.isWitnessedBefore(COMMITMENT, 1_799_999_999));
        assertFalse(registry.isWitnessedBefore(keccak256("never witnessed"), type(uint64).max));
    }
}
