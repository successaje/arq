// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {ArqRegistry} from "../src/ArqRegistry.sol";

/// @notice Deploys ArqRegistry. The deployer needs a registered ML-DSA-87 key and a
///         live EVM window WITHOUT allowed_targets (scoped windows refuse contract
///         creation): `pnpm window register && pnpm window open`, then deploy.
///         After deploying, open scoped windows that list only the registry.
contract DeployArq is Script {
    function run() external returns (ArqRegistry registry) {
        uint256 deployerKey = vm.envUint("PRIVATE_KEY");
        string memory chainId = vm.envOr("ARQ_CHAIN_ID", string("qorechain-diana"));
        vm.startBroadcast(deployerKey);
        registry = new ArqRegistry(chainId);
        vm.stopBroadcast();
        console.log("ArqRegistry deployed at", address(registry));
        console.log("Bound to chain id", chainId);
    }
}
