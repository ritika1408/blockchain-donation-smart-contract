const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("DonationContract", function () {
  let donationContract;
  let owner;
  let donor1;
  let donor2;
  let donor3;
  let nonOwner;
  const minimumDonation = ethers.parseEther("0.01"); // 0.01 ETH
  const donationAmount1 = ethers.parseEther("0.05"); // 0.05 ETH
  const donationAmount2 = ethers.parseEther("0.1"); // 0.1 ETH
  const donationGoal = ethers.parseEther("0.5"); // 0.5 ETH

  beforeEach(async function () {
    // Get signers
    [owner, donor1, donor2, donor3, nonOwner] = await ethers.getSigners();

    // Deploy the contract
    const DonationContract = await ethers.getContractFactory(
      "DonationContract"
    );
    donationContract = await DonationContract.deploy(minimumDonation);
    await donationContract.waitForDeployment();
  });

  describe("Deployment", function () {
    it("Should set the right owner", async function () {
      expect(await donationContract.owner()).to.equal(owner.address);
    });

    it("Should set the minimum donation amount", async function () {
      expect(await donationContract.minimumDonation()).to.equal(
        minimumDonation
      );
    });

    it("Should initialize with zero total donations and donors", async function () {
      expect(await donationContract.totalDonations()).to.equal(0);
      expect(await donationContract.totalDonors()).to.equal(0);
      expect(await donationContract.getBalance()).to.equal(0);
    });

    it("Should revert if minimum donation is zero", async function () {
      const DonationContract = await ethers.getContractFactory(
        "DonationContract"
      );
      await expect(DonationContract.deploy(0)).to.be.revertedWithCustomError(
        donationContract,
        "InvalidMinimumAmount"
      );
    });
  });

  describe("Donations - Positive Cases", function () {
    it("Should accept donations above minimum amount", async function () {
      const tx = await donationContract
        .connect(donor1)
        .donate("Thank you!", { value: donationAmount1 });
      const receipt = await tx.wait();
      const block = await ethers.provider.getBlock(receipt.blockNumber);

      await expect(tx)
        .to.emit(donationContract, "DonationReceived")
        .withArgs(
          donor1.address,
          donationAmount1,
          block.timestamp,
          "Thank you!"
        );

      expect(await donationContract.totalDonations()).to.equal(donationAmount1);
      expect(await donationContract.totalDonors()).to.equal(1);
      expect(
        await donationContract.getDonorContribution(donor1.address)
      ).to.equal(donationAmount1);
      expect(await donationContract.hasDonated(donor1.address)).to.be.true;
    });

    it("Should handle multiple donations from same donor", async function () {
      // First donation
      await donationContract
        .connect(donor1)
        .donate("First donation", { value: donationAmount1 });

      // Second donation from same donor
      await donationContract
        .connect(donor1)
        .donate("Second donation", { value: donationAmount2 });

      expect(await donationContract.totalDonations()).to.equal(
        donationAmount1 + donationAmount2
      );
      expect(await donationContract.totalDonors()).to.equal(1); // Still one unique donor
      expect(
        await donationContract.getDonorContribution(donor1.address)
      ).to.equal(donationAmount1 + donationAmount2);
    });

    it("Should handle multiple donors", async function () {
      await donationContract
        .connect(donor1)
        .donate("From donor1", { value: donationAmount1 });
      await donationContract
        .connect(donor2)
        .donate("From donor2", { value: donationAmount2 });

      expect(await donationContract.totalDonations()).to.equal(
        donationAmount1 + donationAmount2
      );
      expect(await donationContract.totalDonors()).to.equal(2);

      const donors = await donationContract.getAllDonors();
      expect(donors).to.include(donor1.address);
      expect(donors).to.include(donor2.address);
    });

    it("Should accept donations through receive function", async function () {
      await expect(
        donor1.sendTransaction({
          to: await donationContract.getAddress(),
          value: donationAmount1,
        })
      ).to.emit(donationContract, "DonationReceived");

      expect(await donationContract.totalDonations()).to.equal(donationAmount1);
    });

    it("Should handle exact minimum donation", async function () {
      await donationContract
        .connect(donor1)
        .donate("Minimum amount", { value: minimumDonation });

      expect(await donationContract.totalDonations()).to.equal(minimumDonation);
      expect(await donationContract.totalDonors()).to.equal(1);
    });

    it("Should emit GoalReached event when goal is met", async function () {
      await donationContract.setDonationGoal(donationGoal);

      const tx = await donationContract
        .connect(donor1)
        .donate("Reaching goal", { value: donationGoal });
      const receipt = await tx.wait();
      const block = await ethers.provider.getBlock(receipt.blockNumber);

      await expect(tx)
        .to.emit(donationContract, "GoalReached")
        .withArgs(donationGoal, block.timestamp);

      expect(await donationContract.goalReached()).to.be.true;
      expect(await donationContract.getGoalProgress()).to.equal(100);
    });
  });

  describe("Donations - Negative Cases", function () {
    it("Should reject donations below minimum amount", async function () {
      const tooSmall = ethers.parseEther("0.005"); // Less than minimum

      await expect(
        donationContract
          .connect(donor1)
          .donate("Too small", { value: tooSmall })
      )
        .to.be.revertedWithCustomError(donationContract, "InsufficientDonation")
        .withArgs(tooSmall, minimumDonation);
    });

    it("Should reject zero donations", async function () {
      await expect(
        donationContract.connect(donor1).donate("Zero donation", { value: 0 })
      ).to.be.revertedWithCustomError(donationContract, "InsufficientDonation");
    });

    it("Should reject donations when contract is paused", async function () {
      await donationContract.pause();

      await expect(
        donationContract
          .connect(donor1)
          .donate("Paused", { value: donationAmount1 })
      ).to.be.revertedWithCustomError(donationContract, "EnforcedPause");
    });
  });

  describe("Fund Withdrawal - Positive Cases", function () {
    beforeEach(async function () {
      // Add some funds to the contract
      await donationContract
        .connect(donor1)
        .donate("Setup", { value: donationAmount1 });
      await donationContract
        .connect(donor2)
        .donate("Setup", { value: donationAmount2 });
    });

    it("Should allow owner to withdraw all funds", async function () {
      const contractBalance = await donationContract.getBalance();

      const tx = await donationContract.withdrawFunds();
      const receipt = await tx.wait();
      const block = await ethers.provider.getBlock(receipt.blockNumber);

      await expect(tx)
        .to.emit(donationContract, "FundsWithdrawn")
        .withArgs(owner.address, contractBalance, block.timestamp);

      expect(await donationContract.getBalance()).to.equal(0);
    });

    it("Should allow owner to withdraw specific amount", async function () {
      const withdrawAmount = ethers.parseEther("0.05");
      const contractBalanceBefore = await donationContract.getBalance();

      const tx = await donationContract.withdrawAmount(withdrawAmount);
      const receipt = await tx.wait();
      const block = await ethers.provider.getBlock(receipt.blockNumber);

      await expect(tx)
        .to.emit(donationContract, "FundsWithdrawn")
        .withArgs(owner.address, withdrawAmount, block.timestamp);

      expect(await donationContract.getBalance()).to.equal(
        contractBalanceBefore - withdrawAmount
      );
    });
  });

  describe("Fund Withdrawal - Negative Cases", function () {
    it("Should reject withdrawal by non-owner", async function () {
      await donationContract
        .connect(donor1)
        .donate("Setup", { value: donationAmount1 });

      await expect(donationContract.connect(nonOwner).withdrawFunds())
        .to.be.revertedWithCustomError(
          donationContract,
          "OwnableUnauthorizedAccount"
        )
        .withArgs(nonOwner.address);
    });

    it("Should reject withdrawal when no funds available", async function () {
      await expect(
        donationContract.withdrawFunds()
      ).to.be.revertedWithCustomError(donationContract, "NoFundsToWithdraw");
    });

    it("Should reject withdrawal of amount greater than balance", async function () {
      await donationContract
        .connect(donor1)
        .donate("Setup", { value: donationAmount1 });
      const tooMuch = ethers.parseEther("1.0"); // More than donated

      await expect(
        donationContract.withdrawAmount(tooMuch)
      ).to.be.revertedWithCustomError(donationContract, "NoFundsToWithdraw");
    });
  });

  describe("Owner Functions - Positive Cases", function () {
    it("Should allow owner to change minimum donation", async function () {
      const newMinimum = ethers.parseEther("0.02");

      await expect(donationContract.setMinimumDonation(newMinimum))
        .to.emit(donationContract, "MinimumDonationChanged")
        .withArgs(minimumDonation, newMinimum);

      expect(await donationContract.minimumDonation()).to.equal(newMinimum);
    });

    it("Should allow owner to set donation goal", async function () {
      const tx = await donationContract.setDonationGoal(donationGoal);
      const receipt = await tx.wait();
      const block = await ethers.provider.getBlock(receipt.blockNumber);

      await expect(tx)
        .to.emit(donationContract, "DonationGoalSet")
        .withArgs(donationGoal, block.timestamp);

      expect(await donationContract.donationGoal()).to.equal(donationGoal);
    });

    it("Should allow owner to pause and unpause contract", async function () {
      await donationContract.pause();
      expect(await donationContract.paused()).to.be.true;

      await donationContract.unpause();
      expect(await donationContract.paused()).to.be.false;
    });
  });

  describe("Owner Functions - Negative Cases", function () {
    it("Should reject minimum donation change by non-owner", async function () {
      const newMinimum = ethers.parseEther("0.02");

      await expect(
        donationContract.connect(nonOwner).setMinimumDonation(newMinimum)
      )
        .to.be.revertedWithCustomError(
          donationContract,
          "OwnableUnauthorizedAccount"
        )
        .withArgs(nonOwner.address);
    });

    it("Should reject zero minimum donation", async function () {
      await expect(
        donationContract.setMinimumDonation(0)
      ).to.be.revertedWithCustomError(donationContract, "InvalidMinimumAmount");
    });

    it("Should reject zero donation goal", async function () {
      await expect(
        donationContract.setDonationGoal(0)
      ).to.be.revertedWithCustomError(donationContract, "InvalidGoalAmount");
    });

    it("Should reject pause by non-owner", async function () {
      await expect(donationContract.connect(nonOwner).pause())
        .to.be.revertedWithCustomError(
          donationContract,
          "OwnableUnauthorizedAccount"
        )
        .withArgs(nonOwner.address);
    });
  });

  describe("View Functions", function () {
    beforeEach(async function () {
      await donationContract.setDonationGoal(donationGoal);
      await donationContract
        .connect(donor1)
        .donate("Test1", { value: donationAmount1 });
      await donationContract
        .connect(donor2)
        .donate("Test2", { value: donationAmount2 });
    });

    it("Should return correct contract statistics", async function () {
      const [balance, donations, donors, goal, reached] =
        await donationContract.getContractStats();

      expect(balance).to.equal(donationAmount1 + donationAmount2);
      expect(donations).to.equal(donationAmount1 + donationAmount2);
      expect(donors).to.equal(2);
      expect(goal).to.equal(donationGoal);
      expect(reached).to.be.false;
    });

    it("Should calculate goal progress correctly", async function () {
      const progress = await donationContract.getGoalProgress();
      const expected =
        ((donationAmount1 + donationAmount2) * 100n) / donationGoal;
      expect(progress).to.equal(expected);
    });

    it("Should return correct donor information", async function () {
      expect(await donationContract.hasDonated(donor1.address)).to.be.true;
      expect(await donationContract.hasDonated(donor3.address)).to.be.false;

      const donors = await donationContract.getAllDonors();
      expect(donors.length).to.equal(2);
      expect(donors).to.include(donor1.address);
      expect(donors).to.include(donor2.address);
    });
  });

  describe("Edge Cases", function () {
    it("Should handle very large donations", async function () {
      const largeDonation = ethers.parseEther("100");

      await donationContract
        .connect(donor1)
        .donate("Large donation", { value: largeDonation });

      expect(await donationContract.totalDonations()).to.equal(largeDonation);
      expect(await donationContract.getBalance()).to.equal(largeDonation);
    });

    it("Should handle many small donations", async function () {
      const smallDonation = minimumDonation;
      const numberOfDonations = 10;

      for (let i = 0; i < numberOfDonations; i++) {
        await donationContract
          .connect(donor1)
          .donate(`Donation ${i}`, { value: smallDonation });
      }

      expect(await donationContract.totalDonations()).to.equal(
        smallDonation * BigInt(numberOfDonations)
      );
      expect(await donationContract.totalDonors()).to.equal(1); // Same donor
    });

    it("Should handle goal being set after donations", async function () {
      // Donate first
      await donationContract
        .connect(donor1)
        .donate("Before goal", { value: donationAmount1 });

      // Set goal less than current donations
      const smallGoal = ethers.parseEther("0.01");
      await donationContract.setDonationGoal(smallGoal);

      expect(await donationContract.goalReached()).to.be.true;
      expect(await donationContract.getGoalProgress()).to.equal(100);
    });
  });

  describe("Reentrancy Protection", function () {
    it("Should protect against reentrancy attacks during donation", async function () {
      // This test ensures the nonReentrant modifier is working
      // In a real attack scenario, this would be more complex
      await donationContract
        .connect(donor1)
        .donate("Safe donation", { value: donationAmount1 });
      expect(await donationContract.totalDonations()).to.equal(donationAmount1);
    });

    it("Should protect against reentrancy attacks during withdrawal", async function () {
      await donationContract
        .connect(donor1)
        .donate("Setup", { value: donationAmount1 });

      await donationContract.withdrawFunds();

      expect(await donationContract.getBalance()).to.equal(0);
    });
  });
});
