module.exports = {
  networks: {
    development: {
      host: "ganache",
      port: 8545,
      network_id: "*", // Match any network id
    },
  },
  compilers: {
    solc: {
      version: "0.8.19", // Fetch exact version from solc-bin
    },
  },
  contracts_directory: "./contracts",
  contracts_build_directory: "./build/contracts",
};
