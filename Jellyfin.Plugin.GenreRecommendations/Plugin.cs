using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.Loader;
using System.Threading.Tasks;
using Jellyfin.Plugin.GenreRecommendations.Configuration;
using Jellyfin.Plugin.GenreRecommendations.Helpers;
using MediaBrowser.Common.Configuration;
using MediaBrowser.Common.Plugins;
using MediaBrowser.Model.Plugins;
using MediaBrowser.Model.Serialization;
using Newtonsoft.Json.Linq;

namespace Jellyfin.Plugin.GenreRecommendations;

public class Plugin : BasePlugin<PluginConfiguration>, IHasWebPages
{
    public const string PluginGuid = "a3b1c5d2-e4f6-4801-b9c7-3d2e8f1a0b5c";

    private const int FileTransformationMaxRetries = 30;
    private const int FileTransformationRetryDelayMs = 1000;

    private readonly IApplicationPaths _applicationPaths;

    public Plugin(IApplicationPaths applicationPaths, IXmlSerializer xmlSerializer)
        : base(applicationPaths, xmlSerializer)
    {
        Instance = this;
        _applicationPaths = applicationPaths;

        // Defer File Transformation registration until that plugin has initialized,
        // then fall back to patching index.html directly.
        _ = Task.Run(async () =>
        {
            for (var i = 0; i < FileTransformationMaxRetries; i++)
            {
                await Task.Delay(FileTransformationRetryDelayMs).ConfigureAwait(false);
                try
                {
                    if (TryRegisterFileTransformation())
                    {
                        return;
                    }
                }
                catch
                {
                    // File Transformation not ready yet; retry.
                }
            }

            InjectScript();
        });
    }

    public static Plugin? Instance { get; private set; }

    public override string Name => "Genre Recommendations";

    public override Guid Id => Guid.Parse(PluginGuid);

    public override string Description => "Wöchentlich wechselnde Genre-Empfehlungen auf der Jellyfin-Startseite.";

    private string IndexHtmlPath => Path.Combine(_applicationPaths.WebPath, "index.html");

    private bool TryRegisterFileTransformation()
    {
        Assembly? fileTransformationAssembly =
            AssemblyLoadContext.All.SelectMany(x => x.Assemblies).FirstOrDefault(x =>
                x.FullName?.Contains(".FileTransformation", StringComparison.Ordinal) ?? false);

        if (fileTransformationAssembly == null)
        {
            return false;
        }

        Type? pluginInterfaceType = fileTransformationAssembly.GetType("Jellyfin.Plugin.FileTransformation.PluginInterface");
        if (pluginInterfaceType == null)
        {
            return false;
        }

        var payload = new JObject
        {
            { "id", PluginGuid },
            { "fileNamePattern", "index.html" },
            { "callbackAssembly", GetType().Assembly.FullName },
            { "callbackClass", typeof(TransformationPatches).FullName },
            { "callbackMethod", nameof(TransformationPatches.IndexHtml) }
        };

        pluginInterfaceType.GetMethod("RegisterTransformation")?.Invoke(null, new object?[] { payload });
        return true;
    }

    private void TryUnregisterFileTransformation()
    {
        try
        {
            Assembly? fileTransformationAssembly =
                AssemblyLoadContext.All.SelectMany(x => x.Assemblies).FirstOrDefault(x =>
                    x.FullName?.Contains(".FileTransformation", StringComparison.Ordinal) ?? false);

            if (fileTransformationAssembly == null)
            {
                return;
            }

            Type? pluginInterfaceType = fileTransformationAssembly.GetType("Jellyfin.Plugin.FileTransformation.PluginInterface");
            pluginInterfaceType?.GetMethod("RemoveTransformation", new[] { typeof(Guid) })?
                .Invoke(null, new object[] { Guid.Parse(PluginGuid) });
        }
        catch
        {
            // Best effort.
        }
    }

    public void InjectScript() => UpdateIndexHtml(inject: true);

    public void CleanupInjection()
    {
        TryUnregisterFileTransformation();
        UpdateIndexHtml(inject: false);
    }

    private void UpdateIndexHtml(bool inject)
    {
        try
        {
            var indexPath = IndexHtmlPath;
            if (!File.Exists(indexPath))
            {
                return;
            }

            var content = File.ReadAllText(indexPath);
            var updatedContent = inject
                ? TransformationPatches.IndexHtml(new PatchRequestPayload { Contents = content })
                : TransformationPatches.RemoveScript(content);

            if (content != updatedContent)
            {
                File.WriteAllText(indexPath, updatedContent);
            }
        }
        catch
        {
            // Best effort — do not break plugin initialization (e.g. read-only web root).
        }
    }

    public override void OnUninstalling()
    {
        CleanupInjection();
        base.OnUninstalling();
    }

    public IEnumerable<PluginPageInfo> GetPages()
    {
        var prefix = GetType().Namespace;
        return new[]
        {
            new PluginPageInfo
            {
                Name = Name,
                EmbeddedResourcePath = $"{prefix}.Configuration.configPage.html"
            },
            new PluginPageInfo
            {
                Name = "GenreRecommendationsConfigJS",
                EmbeddedResourcePath = $"{prefix}.Configuration.configPage.js"
            },
            new PluginPageInfo
            {
                Name = "genrerecommendations.js",
                EmbeddedResourcePath = $"{prefix}.Web.genrerecommendations.js"
            }
        };
    }
}
