// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

contract EmergencyActionVault {
    address public owner;
    uint256 public activeAlertsCount;

    // Afet anında tetiklenecek eventler
    event FundsDeposited(address indexed donor, uint256 amount);
    event EmergencyTriggered(string region, uint256 riskLevel, uint256 fundsDispatched);

    // Sadece adminin/sistemin (Yani .NET Backend'imizin) tetikleyebilmesi için modifier
    modifier onlyOwner() {
        require(msg.sender == owner, "Only authorized backend can trigger alerts");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    // Sisteme acil durum fonu yatırma fonksiyonu
    function depositFunds() external payable {
        require(msg.value > 0, "Deposit amount must be greater than zero");
        emit FundsDeposited(msg.sender, msg.value);
    }

    // .NET Backend'den AI risk seviyesi yüksek geldiğinde tetiklenecek fonksiyon
    function triggerEarlyWarningAction(string memory _region, uint256 _riskLevel) external onlyOwner {
        require(_riskLevel >= 57, "Risk level not critical enough for action");
        require(address(this).balance > 0, "No funds available for dispatch");

        activeAlertsCount++;
        
        // Örnek: İçerideki paranın %10'unu anında bölgedeki cüzdanlara/kurumlara aktar
        uint256 dispatchAmount = address(this).balance / 10;
        
        // Burada gerçek bir senaryoda paranın gönderileceği adresler olur
        // Şimdilik sadece sistemi tetikliyoruz
        
        emit EmergencyTriggered(_region, _riskLevel, dispatchAmount);
    }

    // Sözleşmedeki toplam bakiyeyi görme
    function getVaultBalance() external view returns (uint256) {
        return address(this).balance;
    }
}