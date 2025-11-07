const { ethers } = require("hardhat");

async function main() {
  console.log(" Starting DonationContract deployment...\n");

  // Get the signers
  const [deployer] = await ethers.getSigners();
  console.log(" Deploying contracts with account:", deployer.address);

  // Get deployer balance
  const balance = await ethers.provider.getBalance(deployer.address);
  console.log(" Account balance:", ethers.formatEther(balance), "ETH\n");

  // Deploy contract parameters
  const minimumDonation = ethers.parseEther("0.01"); // 0.01 ETH minimum donation
  console.log(
    " Minimum donation amount:",
    ethers.formatEther(minimumDonation),
    "ETH"
  );

  // Deploy the DonationContract
  console.log(" Deploying DonationContract...");
  const DonationContract = await ethers.getContractFactory("DonationContract");
  const donationContract = await DonationContract.deploy(minimumDonation);

  // Wait for deployment
  await donationContract.waitForDeployment();
  const contractAddress = await donationContract.getAddress();

  console.log(" DonationContract deployed successfully!");
  console.log(" Contract address:", contractAddress);
  console.log(" Contract owner:", await donationContract.owner());
  console.log(
    "💎 Minimum donation:",
    ethers.formatEther(await donationContract.minimumDonation()),
    "ETH"
  );

  // Get network information
  const network = await ethers.provider.getNetwork();
  console.log(" Network:", network.name);
  console.log(" Chain ID:", network.chainId.toString());

  // Save deployment information
  const deploymentInfo = {
    network: network.name,
    chainId: network.chainId.toString(),
    contractAddress: contractAddress,
    deployerAddress: deployer.address,
    minimumDonation: ethers.formatEther(minimumDonation),
    deploymentTime: new Date().toISOString(),
    transactionHash: donationContract.deploymentTransaction()?.hash,
  };

  console.log("\n Deployment Summary:");
  console.log(JSON.stringify(deploymentInfo, null, 2));

  // Optional: Set donation goal if specified
  const donationGoal = process.env.DONATION_GOAL;
  if (donationGoal) {
    console.log("\n Setting donation goal...");
    const goalInWei = ethers.parseEther(donationGoal);
    const tx = await donationContract.setDonationGoal(goalInWei);
    await tx.wait();
    console.log(" Donation goal set to:", donationGoal, "ETH");
  }

  console.log("\n🎉 Deployment completed successfully!");
  console.log("\n📖 Next steps:");
  console.log("1. Verify the contract on Etherscan (if on a public network)");
  console.log("2. Fund the deployer account to interact with the contract");
  console.log("3. Test donations using the contract address");
  console.log("4. Monitor contract events and transactions");

  return {
    contract: donationContract,
    address: contractAddress,
    deployer: deployer.address,
  };
}

// Error handling
main()
  .then(() => {
    console.log("\n✅ Script execution completed successfully");
    process.exit(0);
  })
  .catch((error) => {
    console.error("\n❌ Deployment failed:");
    console.error(error);
    process.exit(1);
  });
