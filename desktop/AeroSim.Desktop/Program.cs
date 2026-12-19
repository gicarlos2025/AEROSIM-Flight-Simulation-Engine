using System.Drawing;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Photino.NET;

namespace AeroSim.Desktop;

internal static class Program
{
    [STAThread]
    private static void Main(string[] args)
    {
        try { Run(args); }
        catch (Exception error)
        {
            var folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "AeroSim");
            Directory.CreateDirectory(folder);
            File.WriteAllText(Path.Combine(folder, "startup-error.log"), error.ToString());
            throw;
        }
    }
    private static void Run(string[] args)
    {
        var assets = Path.Combine(AppContext.BaseDirectory, "wwwroot");
        if (!File.Exists(Path.Combine(assets, "index.html"))) throw new FileNotFoundException("Build web assets first.");
        var builder = WebApplication.CreateSlimBuilder();
        builder.Logging.ClearProviders();
        // Stable origin preserves WebView localStorage across launches. A conflicting listener fails closed.
        builder.WebHost.UseUrls("http://127.0.0.1:43197");
        var server = builder.Build();
        server.MapGet("/{**asset}", async context =>
        {
            var relative = context.Request.RouteValues["asset"]?.ToString() ?? "index.html";
            if (relative.Length == 0) relative = "index.html";
            var path = Path.GetFullPath(Path.Combine(assets, relative));
            if (!path.StartsWith(assets + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase)
                || !File.Exists(path)) { context.Response.StatusCode = 404; return; }
            context.Response.Headers["Cache-Control"] = "no-store";
            context.Response.Headers["X-Content-Type-Options"] = "nosniff";
            context.Response.ContentType = Path.GetExtension(path).ToLowerInvariant() switch
            {
                ".js" => "text/javascript", ".css" => "text/css", ".html" => "text/html; charset=utf-8",
                ".svg" => "image/svg+xml", ".json" or ".map" => "application/json", ".png" => "image/png",
                ".woff2" => "font/woff2", _ => "application/octet-stream"
            };
            await context.Response.SendFileAsync(path);
        });
        server.StartAsync().GetAwaiter().GetResult();
        var address = server.Services.GetRequiredService<IServer>().Features.Get<IServerAddressesFeature>()!.Addresses.Single();
        if (args.Contains("--server-smoke", StringComparer.Ordinal))
        {
            using var client = new HttpClient();
            var html = client.GetStringAsync(address + "/index.html").GetAwaiter().GetResult();
            if (!html.Contains("AeroSim", StringComparison.Ordinal)) throw new InvalidDataException("Web root unavailable");
            File.WriteAllText(Path.Combine(AppContext.BaseDirectory, "server-smoke.txt"), "PASS: localhost assets and HTML loaded");
        }
        else
        {
            var bridge = new Bridge(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "AeroSim", "v1"));
            var window = new PhotinoWindow().SetTitle("AeroSim — Flight Simulation Engine")
                .SetUseOsDefaultSize(false).SetSize(new Size(1440, 900)).Center().SetResizable(true)
                .RegisterWebMessageReceivedHandler((sender, message) =>
                {
                    if (sender is PhotinoWindow host) host.SendWebMessage(bridge.Handle(message));
                })
                .Load(address + "/index.html");
            window.WaitForClose();
        }
        server.StopAsync().GetAwaiter().GetResult();
        server.DisposeAsync().AsTask().GetAwaiter().GetResult();
    }
}
