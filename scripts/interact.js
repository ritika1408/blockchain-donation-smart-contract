const { ethers } = require("hardhat");

async function main() {
  console.log("🔗 DonationContract Interaction Script\n");

  // Get contract address from command line arguments or environment
  const contractAddress = process.env.CONTRACT_ADDRESS || process.argv[2];

  if (!contractAddress) {
    console.error("Please provide contract address:");
    console.log("   npm run interact <contract_address>");
    console.log("   or set CONTRACT_ADDRESS environment variable");
    process.exit(1);
  }

  // Get signers
  const [owner, donor1, donor2] = await ethers.getSigners();

  console.log("📍 Contract Address:", contractAddress);
  console.log("👤 Owner Address:", owner.address);
  console.log("🤝 Donor1 Address:", donor1.address);
  console.log("🤝 Donor2 Address:", donor2.address);

  // Connect to the deployed contract
  const DonationContract = await ethers.getContractFactory("DonationContract");
  const contract = DonationContract.attach(contractAddress);

  try {
    // Display initial contract state
    console.log("\n📊 Initial Contract State:");
    const [balance, donations, donors, goal, reached] =
      await contract.getContractStats();
    console.log("💰 Contract Balance:", ethers.formatEther(balance), "ETH");
    console.log("💎 Total Donations:", ethers.formatEther(donations), "ETH");
    console.log("👥 Total Donors:", donors.toString());
    console.log("🎯 Donation Goal:", ethers.formatEther(goal), "ETH");
    console.log("🏆 Goal Reached:", reached);
    console.log(
      "💫 Minimum Donation:",
      ethers.formatEther(await contract.minimumDonation()),
      "ETH"
    );

    // Set a donation goal (only owner can do this)
    console.log("\n🎯 Setting donation goal to 0.5 ETH...");
    const goalTx = await contract.setDonationGoal(ethers.parseEther("0.5"));
    await goalTx.wait();
    console.log("Goal set successfully!");

    // Make some test donations
    console.log("\n Making test donations...");

    // Donation 1
    console.log(" Donor1 donating 0.05 ETH...");
    const donation1 = await contract
      .connect(donor1)
      .donate("First donation from donor1!", {
        value: ethers.parseEther("0.05"),
      });
    await donation1.wait();
    console.log(" Donation 1 completed!");

    // Donation 2
    console.log("🤝 Donor2 donating 0.1 ETH...");
    const donation2 = await contract
      .connect(donor2)
      .donate("Donation from donor2!", {
        value: ethers.parseEther("0.1"),
      });
    await donation2.wait();
    console.log(" Donation 2 completed!");

    // Another donation from donor1
    console.log(" Donor1 donating another 0.15 ETH...");
    const donation3 = await contract
      .connect(donor1)
      .donate("Second donation from donor1!", {
        value: ethers.parseEther("0.15"),
      });
    await donation3.wait();
    console.log(" Donation 3 completed!");

    // Display updated contract state
    console.log("\n Updated Contract State:");
    const [newBalance, newDonations, newDonors, newGoal, newReached] =
      await contract.getContractStats();
    console.log(" Contract Balance:", ethers.formatEther(newBalance), "ETH");
    console.log(" Total Donations:", ethers.formatEther(newDonations), "ETH");
    console.log(" Total Donors:", newDonors.toString());
    console.log(" Donation Goal:", ethers.formatEther(newGoal), "ETH");
    console.log(" Goal Reached:", newReached);
    console.log(
      " Goal Progress:",
      (await contract.getGoalProgress()).toString() + "%"
    );

    // Display donor information
    console.log("\n Donor Information:");
    const allDonors = await contract.getAllDonors();
    for (const donorAddress of allDonors) {
      const contribution = await contract.getDonorContribution(donorAddress);
      console.log(
        `   ${donorAddress}: ${ethers.formatEther(contribution)} ETH`
      );
    }

    // Test withdrawal (only owner)
    console.log("\n Testing withdrawal...");
    const withdrawTx = await contract.withdrawFunds();
    await withdrawTx.wait();
    console.log(" Funds withdrawn successfully!");

    // Final state
    const finalBalance = await contract.getBalance();
    console.log(
      " Final Contract Balance:",
      ethers.formatEther(finalBalance),
      "ETH"
    );

    console.log("\n Interaction script completed successfully!");
  } catch (error) {
    console.error("\n Error during interaction:");
    console.error(error.message);

    // Try to get more specific error information
    if (error.data) {
      console.error("Error data:", error.data);
    }
    if (error.reason) {
      console.error("Error reason:", error.reason);
    }
  }
}

main()
  .then(() => {
    console.log("\n Script execution completed");
    process.exit(0);
  })
  .catch((error) => {
    console.error("\n Script failed:");
    console.error(error);
    process.exit(1);
  });
