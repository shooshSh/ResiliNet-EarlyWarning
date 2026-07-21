using Nethereum.Web3;
using Nethereum.Web3.Accounts;
using Nethereum.Contracts;
using Nethereum.Hex.HexTypes; // GAS AYARI İÇİN BU EKLENDİ
using Microsoft.Extensions.Configuration;
using System.Threading.Tasks;
using System; // Exception sınıfı için eklendi

namespace ResiliNet.API.Services
{
    public class BlockchainService
    {
        private readonly string _rpcUrl;
        private readonly string _contractAddress;
        private readonly string _privateKey;
        
        private readonly string _abi = @"[{""inputs"":[{""internalType"":""string"",""name"":""region"",""type"":""string""},{""internalType"":""uint256"",""name"":""riskLevel"",""type"":""uint256""}],""name"":""triggerEarlyWarningAction"",""outputs"":[],""stateMutability"":""nonpayable"",""type"":""function""}]";

        public BlockchainService(IConfiguration configuration)
        {
            // Null ihtimaline karşı varsayılan değerleri sağlama aldık
            _rpcUrl = configuration["Ethereum:RpcUrl"] ?? "https://ethereum-sepolia-rpc.publicnode.com";
            _contractAddress = configuration["Ethereum:ContractAddress"] ?? throw new System.ArgumentNullException("ContractAddress missing");
            
            _privateKey = "0x35ced808acfca002e0eb949da59e53f3249fb10cb33e425e6215586c900ba7fc";
        }

        public async Task<string> TriggerEarlyWarningAsync(string region, int riskLevel)
        {
            var account = new Account(_privateKey, 11155111);
            var web3 = new Web3(account, _rpcUrl);

            var contract = web3.Eth.GetContract(_abi, _contractAddress);
            var triggerFunction = contract.GetFunction("triggerEarlyWarningAction");

            try 
            {
                // İşlem bloğunu try içine aldık
                var receipt = await triggerFunction.SendTransactionAndWaitForReceiptAsync(
                    account.Address,
                    new HexBigInteger(400000), // Gas Limiti (Yakıt) bolca verildi!
                    null, 
                    null, 
                    region,
                    riskLevel
                );

                return receipt.TransactionHash;
            }
            catch (Exception ex) when (ex.Message.ToLower().Contains("insufficient funds"))
            {
                // Eğer hata mesajının içinde "insufficient funds" (yetersiz bakiye) geçiyorsa 
                // sistemi çökertmek yerine kullanıcının/frontend'in anlayacağı bu mesajı fırlatıyoruz:
                throw new Exception("Sistem uyarısı: Test ağındaki acil durum fon depomuzun işlem (gas) bakiyesi tükenmiştir. Lütfen sistem yöneticisiyle iletişime geçin.");
            }
        }
    }
}