// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title ArqStatements
/// @notice Canonical statement text that Arq accounts sign with ML-DSA-87.
///         MUST match packages/core/src/statement.ts byte for byte; golden vectors in
///         contracts/test/ArqRegistry.t.sol and packages/core/test/statement.test.ts pin both.
///
///   witness:  arq-v1|registry=<0x>|witness=<0x>|commitment=<0x..>|dkimKey=<0x..>|selector=<0x..>|nonce=<n>
///   vaultKey: arq-vault-v1|registry=<0x>|account=<0x>|kem=<0x sha256(key)>|nonce=<n>
///
/// The signer wraps the text in the QoreSign message domain:
///   "qorechain-msg-v1|" + chainId + "|" + statement
library ArqStatements {
    string internal constant MESSAGE_DOMAIN = "qorechain-msg-v1|";
    string internal constant WITNESS_VERSION = "arq-v1";
    string internal constant VAULT_KEY_VERSION = "arq-vault-v1";

    bytes16 private constant HEX = "0123456789abcdef";

    function witness(
        address registry,
        address witness_,
        bytes32 commitment,
        bytes32 dkimKeyHash,
        bytes32 selectorHash,
        uint256 nonce
    ) internal pure returns (bytes memory) {
        return abi.encodePacked(
            WITNESS_VERSION,
            "|registry=",
            hexAddress(registry),
            "|witness=",
            hexAddress(witness_),
            "|commitment=",
            hex32(commitment),
            "|dkimKey=",
            hex32(dkimKeyHash),
            "|selector=",
            hex32(selectorHash),
            "|nonce=",
            decimal(nonce)
        );
    }

    function vaultKey(address registry, address account, bytes32 keyHash, uint256 nonce)
        internal
        pure
        returns (bytes memory)
    {
        return abi.encodePacked(
            VAULT_KEY_VERSION,
            "|registry=",
            hexAddress(registry),
            "|account=",
            hexAddress(account),
            "|kem=",
            hex32(keyHash),
            "|nonce=",
            decimal(nonce)
        );
    }

    function hex32(bytes32 value) internal pure returns (bytes memory out) {
        out = new bytes(66);
        out[0] = "0";
        out[1] = "x";
        for (uint256 i = 0; i < 32; i++) {
            uint8 b = uint8(value[i]);
            out[2 + i * 2] = HEX[b >> 4];
            out[3 + i * 2] = HEX[b & 0x0f];
        }
    }

    function hexAddress(address value) internal pure returns (bytes memory out) {
        bytes20 raw = bytes20(value);
        out = new bytes(42);
        out[0] = "0";
        out[1] = "x";
        for (uint256 i = 0; i < 20; i++) {
            uint8 b = uint8(raw[i]);
            out[2 + i * 2] = HEX[b >> 4];
            out[3 + i * 2] = HEX[b & 0x0f];
        }
    }

    function decimal(uint256 value) internal pure returns (bytes memory out) {
        if (value == 0) return "0";
        uint256 digits;
        for (uint256 v = value; v != 0; v /= 10) {
            digits++;
        }
        out = new bytes(digits);
        while (value != 0) {
            digits--;
            out[digits] = bytes1(uint8(48 + (value % 10)));
            value /= 10;
        }
    }
}
