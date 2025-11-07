// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

/**
 * @title DonationContract
 * @dev A smart contract for managing decentralized donations
 * @author Student Project
 */
contract DonationContract is Ownable, ReentrancyGuard, Pausable {
    // State variables
    uint256 public totalDonations;
    uint256 public totalDonors;
    uint256 public minimumDonation;
    uint256 public donationGoal;
    bool public goalReached;
    
    // Mappings
    mapping(address => uint256) public donorContributions;
    mapping(address => bool) public isDonor;
    
    // Arrays to track donors
    address[] public donorsList;
    
    // Events
    event DonationReceived(
        address indexed donor,
        uint256 amount,
        uint256 timestamp,
        string message
    );
    
    event FundsWithdrawn(
        address indexed owner,
        uint256 amount,
        uint256 timestamp
    );
    
    event GoalReached(
        uint256 totalAmount,
        uint256 timestamp
    );
    
    event MinimumDonationChanged(
        uint256 oldAmount,
        uint256 newAmount
    );
    
    event DonationGoalSet(
        uint256 goalAmount,
        uint256 timestamp
    );
    
    // Custom errors
    error InsufficientDonation(uint256 sent, uint256 minimum);
    error NoFundsToWithdraw();
    error WithdrawalFailed();
    error InvalidGoalAmount();
    error InvalidMinimumAmount();
    
    /**
     * @dev Constructor sets the initial owner and minimum donation
     * @param _minimumDonation Minimum donation amount in wei
     */
    constructor(uint256 _minimumDonation) Ownable(msg.sender) {
        if (_minimumDonation == 0) revert InvalidMinimumAmount();
        minimumDonation = _minimumDonation;
    }
    
    /**
     * @dev Receive function to accept ETH donations
     */
    receive() external payable {
        donate("");
    }
    
    /**
     * @dev Fallback function to accept ETH donations
     */
    fallback() external payable {
        donate("");
    }
    
    /**
     * @dev Donate ETH to the contract with an optional message
     * @param _message Optional message from the donor
     */
    function donate(string memory _message) public payable nonReentrant whenNotPaused {
        if (msg.value < minimumDonation) {
            revert InsufficientDonation(msg.value, minimumDonation);
        }
        
        // Update donor information
        if (!isDonor[msg.sender]) {
            isDonor[msg.sender] = true;
            donorsList.push(msg.sender);
            totalDonors++;
        }
        
        // Update contribution amounts
        donorContributions[msg.sender] += msg.value;
        totalDonations += msg.value;
        
        // Check if goal is reached
        if (donationGoal > 0 && totalDonations >= donationGoal && !goalReached) {
            goalReached = true;
            emit GoalReached(totalDonations, block.timestamp);
        }
        
        emit DonationReceived(msg.sender, msg.value, block.timestamp, _message);
    }
    
    /**
     * @dev Withdraw all funds from the contract (only owner)
     */
    function withdrawFunds() external onlyOwner nonReentrant {
        uint256 balance = address(this).balance;
        if (balance == 0) revert NoFundsToWithdraw();
        
        (bool success, ) = payable(owner()).call{value: balance}("");
        if (!success) revert WithdrawalFailed();
        
        emit FundsWithdrawn(owner(), balance, block.timestamp);
    }
    
    /**
     * @dev Withdraw a specific amount from the contract (only owner)
     * @param _amount Amount to withdraw in wei
     */
    function withdrawAmount(uint256 _amount) external onlyOwner nonReentrant {
        uint256 balance = address(this).balance;
        if (balance == 0 || _amount > balance) revert NoFundsToWithdraw();
        
        (bool success, ) = payable(owner()).call{value: _amount}("");
        if (!success) revert WithdrawalFailed();
        
        emit FundsWithdrawn(owner(), _amount, block.timestamp);
    }
    
    /**
     * @dev Set minimum donation amount (only owner)
     * @param _minimumDonation New minimum donation amount in wei
     */
    function setMinimumDonation(uint256 _minimumDonation) external onlyOwner {
        if (_minimumDonation == 0) revert InvalidMinimumAmount();
        
        uint256 oldAmount = minimumDonation;
        minimumDonation = _minimumDonation;
        
        emit MinimumDonationChanged(oldAmount, _minimumDonation);
    }
    
    /**
     * @dev Set donation goal (only owner)
     * @param _goal Goal amount in wei
     */
    function setDonationGoal(uint256 _goal) external onlyOwner {
        if (_goal == 0) revert InvalidGoalAmount();
        
        donationGoal = _goal;
        goalReached = totalDonations >= _goal;
        
        emit DonationGoalSet(_goal, block.timestamp);
    }
    
    /**
     * @dev Pause the contract (only owner)
     */
    function pause() external onlyOwner {
        _pause();
    }
    
    /**
     * @dev Unpause the contract (only owner)
     */
    function unpause() external onlyOwner {
        _unpause();
    }
    
    /**
     * @dev Get contract balance
     * @return Current balance of the contract
     */
    function getBalance() external view returns (uint256) {
        return address(this).balance;
    }
    
    /**
     * @dev Get total number of donors
     * @return Number of unique donors
     */
    function getTotalDonors() external view returns (uint256) {
        return totalDonors;
    }
    
    /**
     * @dev Get donor contribution amount
     * @param _donor Address of the donor
     * @return Contribution amount by the donor
     */
    function getDonorContribution(address _donor) external view returns (uint256) {
        return donorContributions[_donor];
    }
    
    /**
     * @dev Get all donors addresses
     * @return Array of donor addresses
     */
    function getAllDonors() external view returns (address[] memory) {
        return donorsList;
    }
    
    /**
     * @dev Check if address has donated
     * @param _address Address to check
     * @return True if address has donated
     */
    function hasDonated(address _address) external view returns (bool) {
        return isDonor[_address];
    }
    
    /**
     * @dev Get donation progress towards goal
     * @return percentage Progress as a percentage (0-100)
     */
    function getGoalProgress() external view returns (uint256 percentage) {
        if (donationGoal == 0) return 0;
        if (totalDonations >= donationGoal) return 100;
        return (totalDonations * 100) / donationGoal;
    }
    
    /**
     * @dev Get contract statistics
     * @return balance Current contract balance
     * @return donations Total donations received
     * @return donors Total number of donors
     * @return goal Current donation goal
     * @return reached Whether goal is reached
     */
    function getContractStats() external view returns (
        uint256 balance,
        uint256 donations,
        uint256 donors,
        uint256 goal,
        bool reached
    ) {
        return (
            address(this).balance,
            totalDonations,
            totalDonors,
            donationGoal,
            goalReached
        );
    }
}