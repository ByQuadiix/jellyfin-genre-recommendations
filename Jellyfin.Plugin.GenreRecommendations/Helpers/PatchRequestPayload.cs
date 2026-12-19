using System.Text.Json.Serialization;

namespace Jellyfin.Plugin.GenreRecommendations.Helpers;

/// <summary>
/// Payload model for File Transformation plugin callbacks.
/// </summary>
public class PatchRequestPayload
{
    [JsonPropertyName("contents")]
    public string? Contents { get; set; }
}
