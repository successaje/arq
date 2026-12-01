// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Test double for the QoreChain PQC precompiles. Its runtime code is
///         etched at 0x…0a01 and 0x…0a02 in tests.
///
/// pqcVerify treats a signature as valid iff it equals
/// keccak256(abi.encodePacked(pubkey, message)). That is NOT ML-DSA: it only lets
/// unit tests prove the registry passes the exact pubkey and message bytes.
/// Real ML-DSA-87 coverage lives in the fork test against diana (see TASKS.md, B2).
contract MockPQC {
    struct Status {
        bool registered;
        uint8 algorithmId;
        bytes pubkey;
        bool possessionProven;
    }

    mapping(address => Status) internal statuses;

    function setStatus(address account, bool registered, uint8 algorithmId, bytes calldata pubkey, bool pop) external {
        statuses[account] = Status(registered, algorithmId, pubkey, pop);
    }

    function pqcKeyStatus(address account) external view returns (bool, uint8, bytes memory, bool) {
        Status storage s = statuses[account];
        return (s.registered, s.algorithmId, s.pubkey, s.possessionProven);
    }

    function pqcVerify(bytes calldata pubkey, bytes calldata signature, bytes calldata message)
        external
        pure
        returns (bool)
    {
        return keccak256(signature) == keccak256(abi.encodePacked(mockSign(pubkey, message)));
    }

    function mockSign(bytes calldata pubkey, bytes calldata message) public pure returns (bytes32) {
        return keccak256(abi.encodePacked(pubkey, message));
    }
}
