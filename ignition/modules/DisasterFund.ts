import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

const DisasterFundModule = buildModule("DisasterFundModule", (m) => {
  // DisasterFund sözleşmesini tanımlıyoruz
  const disasterFund = m.contract("DisasterFund");

  return { disasterFund };
});

export default DisasterFundModule;