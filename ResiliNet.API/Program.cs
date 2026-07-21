using Nethereum.Web3;
using Microsoft.AspNetCore.Mvc;

var builder = WebApplication.CreateBuilder(args);

// 1. Enable CORS Policy for Angular Frontend
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAngular",
        policy => policy.WithOrigins("http://localhost:4200")
                        .AllowAnyHeader()
                        .AllowAnyMethod());
});

// Register Blockchain Service
builder.Services.AddScoped<ResiliNet.API.Services.BlockchainService>();

var app = builder.Build();

// 2. Activate CORS Policy
app.UseCors("AllowAngular");

// Health Check / Home Route
app.MapGet("/", () => "ResiliNet AI & Web3 Backend API is Running! 🚀");

// Endpoint to receive AI risk report and trigger Smart Contract
app.MapPost("/api/trigger-alert", async (RiskReport request, ResiliNet.API.Services.BlockchainService blockchainService) =>
{
    // Eşik değerini 57 olarak güncelledik:
    if (request.RiskLevel < 57)
    {
        return Results.Ok(new { 
            Message = "Risk level is normal (below 57). Smart contract was not triggered.", 
            ActionTaken = false 
        });
    }

    // Risk >= 57 ise Blokzincir Relayer çalışır
    var txHash = await blockchainService.TriggerEarlyWarningAsync(request.Region ?? "Unknown", request.RiskLevel);

    return Results.Ok(new { 
        Message = "Critical Risk! Smart contract triggered successfully!", 
        TransactionHash = txHash,
        ActionTaken = true
    });
});

app.Run();

// Data Transfer Object (DTO) for incoming AI payload
public class RiskReport
{
    public string? Region { get; set; }
    public int RiskLevel { get; set; }
}