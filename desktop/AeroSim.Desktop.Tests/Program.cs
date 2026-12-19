using System.Text.Json;
using AeroSim.Desktop;

var directory = Path.Combine(Path.GetTempPath(), "AeroSim test with spaces " + Guid.NewGuid().ToString("N"));
var bridge = new Bridge(directory);
int passed = 0;
void Check(string message, bool expected, string label)
{
    using var reply = JsonDocument.Parse(bridge.Handle(message));
    if (reply.RootElement.GetProperty("ok").GetBoolean() != expected) throw new Exception(label);
    passed++; Console.WriteLine("PASS " + label);
}
try
{
    Check("{broken", false, "invalid JSON");
    Check("[]", false, "nonobject envelope");
    Check("{\"version\":2,\"id\":\"a\",\"type\":\"settings.load\"}", false, "wrong version");
    Check("{\"version\":1,\"id\":\"a\",\"type\":\"../../evil\"}", false, "allowlist/path rejection");
    Check("{\"version\":1,\"id\":\"a\",\"type\":\"settings.load\"}", true, "empty storage");
    Check("{\"version\":1,\"id\":\"a\",\"type\":\"settings.save\",\"payload\":{\"version\":1,\"quality\":\"low\"}}", true, "settings atomic save");
    Check("{\"version\":1,\"id\":\"b\",\"type\":\"settings.load\"}", true, "settings load");
    using (var reply = JsonDocument.Parse(bridge.Handle("{\"version\":1,\"id\":\"b\",\"type\":\"settings.load\"}")))
        if (reply.RootElement.GetProperty("payload").GetProperty("quality").GetString() != "low") throw new Exception("roundtrip");
    passed++;
    Check("{\"version\":1,\"id\":\"a\",\"type\":\"session.save\",\"payload\":{\"version\":1}}", false, "invalid session schema");
    Check("{\"version\":1,\"id\":\"a\",\"type\":\"session.save\",\"payload\":{\"version\":1,\"state\":{\"schemaVersion\":1},\"command\":{}}}", true, "versioned session envelope");
    Check(new string('x', 131073), false, "oversized message");
    File.WriteAllText(Path.Combine(directory, "settings.json"), "broken");
    Check("{\"version\":1,\"id\":\"b\",\"type\":\"settings.load\"}", false, "corrupt stored JSON");
    if (Directory.GetFiles(directory, "*.tmp").Length != 0) throw new Exception("temporary file leak");
    Console.WriteLine($"{passed} assertions passed; path with spaces validated.");
}
finally
{
    // Only files created by this test, at a verified unique temp path.
    foreach (var file in Directory.GetFiles(directory)) File.Delete(file);
    Directory.Delete(directory);
}
