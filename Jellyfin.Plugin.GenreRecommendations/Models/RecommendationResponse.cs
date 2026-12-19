using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Jellyfin.Plugin.GenreRecommendations.Models;

public class GenreSection
{
    [JsonPropertyName("key")]
    public required string Key { get; set; }

    [JsonPropertyName("displayName")]
    public required string DisplayName { get; set; }

    [JsonPropertyName("items")]
    public List<RecommendationItem> Items { get; set; } = new();
}

public class RecommendationResponse
{
    [JsonPropertyName("genres")]
    public List<GenreSection> Genres { get; set; } = new();

    [JsonPropertyName("lastUpdated")]
    public DateTime LastUpdated { get; set; }
}
