using System.Text.RegularExpressions;

namespace Jellyfin.Plugin.GenreRecommendations.Helpers;

/// <summary>
/// Static callbacks for the File Transformation plugin.
/// </summary>
public static class TransformationPatches
{
    private const string PluginName = "Genre Recommendations";
    private const string ScriptSrc = "../GenreRecommendations/InjectionScript";

    public static string IndexHtml(PatchRequestPayload content)
    {
        if (string.IsNullOrEmpty(content.Contents))
        {
            return content.Contents ?? string.Empty;
        }

        var scriptTag = $"<script plugin=\"{PluginName}\" src=\"{ScriptSrc}\" defer></script>";
        var updatedContent = RemoveScript(content.Contents);

        if (updatedContent.Contains("</body>", StringComparison.OrdinalIgnoreCase))
        {
            var bodyIndex = updatedContent.IndexOf("</body>", StringComparison.OrdinalIgnoreCase);
            return updatedContent.Insert(bodyIndex, $"{scriptTag}\n");
        }

        return updatedContent;
    }

    public static string RemoveScript(string content)
    {
        if (string.IsNullOrEmpty(content))
        {
            return content ?? string.Empty;
        }

        var regex = new Regex(
            $"<script[^>]*(?:plugin=[\"']{Regex.Escape(PluginName)}[\"']|src=[\"'][^\"']*{Regex.Escape(ScriptSrc)}[\"'])[^>]*>\\s*</script>\\n?",
            RegexOptions.IgnoreCase);

        return regex.Replace(content, string.Empty);
    }
}
