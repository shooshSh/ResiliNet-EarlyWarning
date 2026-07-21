// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

contract DisasterFund {
    address public owner;
    
    // Fon tetiklendiğinde tetiklenecek olay
    event FundDisbursed(string region, uint256 riskLevel);

    constructor() {
        owner = msg.sender;
    }

    // Risk seviyesi 80 ve üzeriyse fonu serbest bırak
    function triggerEarlyWarningAction(string memory region, uint256 riskLevel) public {
        require(riskLevel >= 80, "Risk seviyesi yeterince yuksek degil!");
        
        // Burada gerçek fon transferi işlemleri (transfer/call) yapılabilir.
        // Şimdilik sistemin tetiklendiğini blockchain üzerinde kanıtlıyoruz.
        emit FundDisbursed(region, riskLevel);
    }
}