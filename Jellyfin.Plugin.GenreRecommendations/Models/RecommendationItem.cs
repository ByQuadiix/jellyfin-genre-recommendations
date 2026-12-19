using System.Text.Json.Serialization;

namespace Jellyfin.Plugin.GenreRecommendations.Models;

public class RecommendationItem
{
    [JsonPropertyName("id")]
    public required string Id { get; set; }

    [JsonPropertyName("name")]
    public required string Name { get; set; }

    [JsonPropertyName("year")]
    public int? Year { get; set; }

    [JsonPropertyName("communityRating")]
    public float? CommunityRating { get; set; }
}
