using System.Text;
using System.Text.Json;

namespace AeroSim.Desktop;

/// <summary>Versioned message boundary. Client can select only four operations, never a path.</summary>
public sealed class Bridge
{
    private const int MaximumBytes = 128 * 1024;
    private readonly string directory;
    private readonly object gate = new();
    public Bridge(string directory) => this.directory = Path.GetFullPath(directory);

    public string Handle(string message)
    {
        string? id = null;
        try
        {
            if (Encoding.UTF8.GetByteCount(message) > MaximumBytes) throw new ArgumentException("Message too large");
            using var document = JsonDocument.Parse(message, new JsonDocumentOptions { MaxDepth = 32 });
            var request = document.RootElement;
            if (request.ValueKind != JsonValueKind.Object) throw new ArgumentException("Invalid envelope");
            if (request.TryGetProperty("id", out var identifier) && identifier.ValueKind == JsonValueKind.String)
                id = identifier.GetString();
            if (string.IsNullOrWhiteSpace(id) || id.Length > 128 || !request.TryGetProperty("version", out var version)
                || !version.TryGetInt32(out var number) || number != 1) throw new ArgumentException("Invalid envelope");
            var type = request.GetProperty("type").GetString();
            if (type is not ("settings.load" or "settings.save" or "session.load" or "session.save"))
                throw new ArgumentException("Operation not allowed");
            var name = type.StartsWith("settings.", StringComparison.Ordinal) ? "settings.json" : "session.json";
            var path = Path.Combine(directory, name);
            lock (gate)
            {
                if (type.EndsWith(".save", StringComparison.Ordinal))
                {
                    var payload = request.GetProperty("payload");
                    ValidatePayload(payload, name);
                    Directory.CreateDirectory(directory);
                    var temporary = Path.Combine(directory, $".{Guid.NewGuid():N}.tmp");
                    try
                    {
                        File.WriteAllText(temporary, payload.GetRawText(), new UTF8Encoding(false));
                        File.Move(temporary, path, true);
                    }
                    finally { if (File.Exists(temporary)) File.Delete(temporary); }
                    return Response(id, true, new { saved = true }, null);
                }
                if (!File.Exists(path)) return Response(id, true, null, null);
                if (new FileInfo(path).Length > MaximumBytes) throw new ArgumentException("Stored payload too large");
                using var stored = JsonDocument.Parse(File.ReadAllText(path));
                ValidatePayload(stored.RootElement, name);
                return Response(id, true, stored.RootElement, null);
            }
        }
        catch (Exception error) when (error is JsonException or ArgumentException or InvalidOperationException
            or KeyNotFoundException or IOException or UnauthorizedAccessException)
        {
            return Response(id, false, null, "Invalid request or unavailable storage");
        }
    }
    private static void ValidatePayload(JsonElement payload, string name)
    {
        if (payload.ValueKind != JsonValueKind.Object || !payload.TryGetProperty("version", out var version)
            || !version.TryGetInt32(out var number) || number != 1) throw new ArgumentException("Invalid payload version");
        if (name == "session.json")
        {
            if (!payload.TryGetProperty("state", out var state) || state.ValueKind != JsonValueKind.Object
                || !state.TryGetProperty("schemaVersion", out var schema) || !schema.TryGetInt32(out var s) || s != 1
                || !payload.TryGetProperty("command", out var command) || command.ValueKind != JsonValueKind.Object)
                throw new ArgumentException("Invalid session");
            // Physical field validation is performed by FlightEngine.restore before any state is consumed.
        }
    }
    private static string Response(string? id, bool ok, object? payload, string? error) =>
        JsonSerializer.Serialize(new { version = 1, id, ok, payload, error });
}
