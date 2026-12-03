using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;

namespace KAFD.EditorTools
{
    /// <summary>
    /// Builds the whole game scene from Assets/KAFD/KAFD.fbx + Assets/Resources/venues.json, then (optionally) the players.
    /// Batch usage:
    ///   Unity -batchmode -quit -projectPath KAFDWalk -executeMethod KAFD.EditorTools.KafdBuilder.BuildAll -logFile -
    ///   (BuildScene only:  -executeMethod KAFD.EditorTools.KafdBuilder.BuildSceneCLI)
    /// Exit code != 0 on any failure, so CI can gate on it.
    /// </summary>
    public static class KafdBuilder
    {
        const string FbxPath = "Assets/KAFD/KAFD.fbx";
        const string GenDir = "Assets/KAFD/Generated";
        const string ScenePath = "Assets/Scenes/KAFD.unity";
        const float PifHeight = 385f;

        // ---------------------------------------------------------------- entry points
        [MenuItem("KAFD/Build Scene")]
        public static void BuildSceneMenu() => BuildScene();

        [MenuItem("KAFD/Build Players (WebGL + Linux)")]
        public static void BuildPlayersMenu() { BuildScene(); BuildPlayers(); }

        public static void BuildSceneCLI() => Guard(() => BuildScene());
        public static void BuildAll() => Guard(() => { BuildScene(); BuildPlayers(); });
        /// <summary>CI entry: builds the scene, then a player for the editor's active build target only.</summary>
        public static void BuildSceneAndTarget() => Guard(() => { BuildScene(); BuildPlayers(EditorUserBuildSettings.activeBuildTarget); });

        static void Guard(Action a)
        {
            try { a(); EditorApplication.Exit(0); }
            catch (Exception e) { Debug.LogError("KAFD BUILD FAILED: " + e); EditorApplication.Exit(1); }
        }

        // ---------------------------------------------------------------- import
        static void ConfigureImporter()
        {
            var mi = (ModelImporter)AssetImporter.GetAtPath(FbxPath) ?? throw new Exception("missing " + FbxPath);
            mi.globalScale = 1f;
            mi.useFileScale = true;
            mi.addCollider = true;                       // MeshColliders for walking on plazas, podiums, skywalks
            mi.indexFormat = ModelImporterIndexFormat.UInt32;
            mi.importCameras = false; mi.importLights = false;
            mi.importAnimation = false; mi.animationType = ModelImporterAnimationType.None;
            mi.materialImportMode = ModelImporterMaterialImportMode.ImportStandard;
            mi.materialLocation = ModelImporterMaterialLocation.InPrefab;
            mi.importNormals = ModelImporterNormals.Import;
            mi.meshCompression = ModelImporterMeshCompression.Off;
            mi.isReadable = false;
            mi.generateSecondaryUV = false;
            mi.SaveAndReimport();
        }

        // ---------------------------------------------------------------- materials
        static readonly Dictionary<string, Color> Base = new Dictionary<string, Color>
        {
            {"villa", C(0.86f,0.76f,0.62f)}, {"apt", C(0.82f,0.74f,0.62f)}, {"stone", C(0.80f,0.70f,0.56f)},
            {"office", C(0.62f,0.64f,0.66f)}, {"low", C(0.70f,0.68f,0.64f)}, {"glass", C(0.30f,0.42f,0.48f)},
            {"wtc", C(0.78f,0.72f,0.62f)}, {"mosque", C(0.95f,0.93f,0.88f)}, {"rac", C(0.90f,0.82f,0.66f)},
            {"road", C(0.16f,0.16f,0.16f)}, {"concrete", C(0.70f,0.69f,0.66f)}, {"path", C(0.80f,0.74f,0.64f)},
            {"grass", C(0.20f,0.36f,0.10f)}, {"water", C(0.05f,0.20f,0.24f)}, {"pitch", C(0.15f,0.40f,0.12f)},
            {"parking", C(0.30f,0.30f,0.29f)}, {"dirt", C(0.55f,0.43f,0.30f)}, {"urban", C(0.66f,0.60f,0.52f)},
            {"ground", C(0.74f,0.66f,0.54f)}, {"pif", C(0.32f,0.45f,0.52f)}, {"kc", C(0.46f,0.52f,0.58f)},
            {"roof", C(0.78f,0.76f,0.72f)}, {"alu", C(0.78f,0.79f,0.80f)}, {"skywalk", C(0.55f,0.68f,0.74f)},
            {"dome", C(0.94f,0.92f,0.86f)},
        };
        static Color C(float r, float g, float b) => new Color(r, g, b, 1f);

        // facade kinds: (bay width m, floor height m, window fraction, glass-dominant)
        static readonly Dictionary<string, (float bay, float floor, float win, bool glassy)> Facade = new Dictionary<string, (float, float, float, bool)>
        {
            {"villa", (4f, 3.6f, 0.25f, false)}, {"apt", (3.5f, 3.2f, 0.32f, false)}, {"stone", (3f, 4f, 0.30f, false)},
            {"office", (1.5f, 4f, 0.62f, false)}, {"low", (3f, 4f, 0.35f, false)}, {"rac", (3f, 4.5f, 0.30f, false)},
            {"wtc", (1.6f, 4.2f, 0.45f, false)}, {"mosque", (5f, 6f, 0.15f, false)},
            {"glass", (1.5f, 4f, 0.88f, true)}, {"pif", (1.5f, 4.2f, 0.9f, true)}, {"kc", (1.5f, 4f, 0.9f, true)},
        };

        static Shader Std => Shader.Find("Standard") ?? throw new Exception("Standard shader missing");

        static Material MakeMaterial(string key)
        {
            Directory.CreateDirectory(GenDir);
            string path = $"{GenDir}/M_{key}.mat";
            var m = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (m == null) { m = new Material(Std); AssetDatabase.CreateAsset(m, path); }
            m.shader = Std;
            var col = Base.TryGetValue(key, out var c) ? c : C(0.7f, 0.7f, 0.7f);
            m.SetColor("_Color", col);
            m.SetFloat("_Glossiness", key == "water" ? 0.92f : 0.15f);
            m.SetFloat("_Metallic", 0f);
            m.mainTexture = null;
            m.DisableKeyword("_EMISSION");

            if (Facade.TryGetValue(key, out var f))
            {
                // UVs are exported in metres (u along the wall, v up) -> tiling = 1 / bay, 1 / floor
                var tex = FacadeTexture(key, f.win, f.glassy);
                m.mainTexture = tex;
                m.mainTextureScale = new Vector2(1f / f.bay, 1f / f.floor);
                m.SetColor("_Color", Color.white);
                m.SetFloat("_Glossiness", f.glassy ? 0.88f : 0.35f);
                m.SetFloat("_Metallic", f.glassy ? 0.55f : 0.05f);
                var spec = SmoothnessMask(key, f.win, f.glassy);       // windows glossy, walls matte
                m.SetTexture("_MetallicGlossMap", spec);
                m.EnableKeyword("_METALLICGLOSSMAP");
                m.SetFloat("_GlossMapScale", 1f);
            }
            else if (key == "skywalk" || key == "alu")
            {
                m.SetFloat("_Glossiness", 0.8f); m.SetFloat("_Metallic", 0.7f);
            }
            else if (key == "road" || key == "ground" || key == "concrete" || key == "path" || key == "grass" || key == "dirt" || key == "parking")
            {
                m.mainTexture = NoiseTexture(key);
                m.mainTextureScale = new Vector2(1f / 8f, 1f / 8f);
                m.SetColor("_Color", Color.white);
            }
            EditorUtility.SetDirty(m);
            return m;
        }

        static Texture2D SaveTex(Texture2D t, string name, bool linear = false)
        {
            string path = $"{GenDir}/{name}.png";
            File.WriteAllBytes(path, t.EncodeToPNG());
            AssetDatabase.ImportAsset(path);
            var ti = (TextureImporter)AssetImporter.GetAtPath(path);
            ti.wrapMode = TextureWrapMode.Repeat; ti.mipmapEnabled = true; ti.anisoLevel = 8;
            ti.sRGBTexture = !linear; ti.textureCompression = TextureImporterCompression.Compressed;
            ti.SaveAndReimport();
            return AssetDatabase.LoadAssetAtPath<Texture2D>(path);
        }

        // One tile = one bay x one floor: mullion frame + spandrel band + glass pane with a vertical sky gradient.
        static Texture2D FacadeTexture(string key, float win, bool glassy)
        {
            const int N = 128;
            var t = new Texture2D(N, N, TextureFormat.RGBA32, true);
            var wall = Base[key];
            var glass = glassy ? Base[key] : new Color(0.22f, 0.30f, 0.36f);
            float wx = Mathf.Sqrt(win) * (glassy ? 1.0f : 0.85f), wy = win / Mathf.Max(wx, 0.01f);
            wx = Mathf.Clamp01(wx); wy = Mathf.Clamp(wy, 0.1f, 0.92f);
            for (int y = 0; y < N; y++)
                for (int x = 0; x < N; x++)
                {
                    float u = (x + 0.5f) / N, v = (y + 0.5f) / N;
                    bool inWin = Mathf.Abs(u - 0.5f) < wx * 0.5f && Mathf.Abs(v - 0.55f) < wy * 0.5f;
                    Color c;
                    if (inWin) { c = Color.Lerp(glass * 0.65f, glass * 1.25f + new Color(0.05f, 0.07f, 0.09f), v); }
                    else if (glassy) c = Color.Lerp(glass * 0.55f, new Color(0.75f, 0.77f, 0.8f), 0.5f); // mullion / spandrel
                    else c = wall * (0.94f + 0.06f * Mathf.PerlinNoise(x * 0.2f, y * 0.2f));
                    c.a = 1; t.SetPixel(x, y, c);
                }
            t.Apply();
            return SaveTex(t, "T_facade_" + key);
        }

        static Texture2D SmoothnessMask(string key, float win, bool glassy)
        {
            const int N = 64;
            var t = new Texture2D(N, N, TextureFormat.RGBA32, true);
            float wx = Mathf.Clamp01(Mathf.Sqrt(win) * (glassy ? 1.0f : 0.85f)), wy = Mathf.Clamp(win / Mathf.Max(wx, 0.01f), 0.1f, 0.92f);
            for (int y = 0; y < N; y++)
                for (int x = 0; x < N; x++)
                {
                    float u = (x + 0.5f) / N, v = (y + 0.5f) / N;
                    bool inWin = Mathf.Abs(u - 0.5f) < wx * 0.5f && Mathf.Abs(v - 0.55f) < wy * 0.5f;
                    // R = metallic, A = smoothness (Standard shader convention)
                    t.SetPixel(x, y, inWin ? new Color(0.6f, 0, 0, 0.93f) : new Color(glassy ? 0.5f : 0f, 0, 0, glassy ? 0.6f : 0.15f));
                }
            t.Apply();
            return SaveTex(t, "T_mg_" + key, linear: true);
        }

        static Texture2D NoiseTexture(string key)
        {
            const int N = 256;
            var t = new Texture2D(N, N, TextureFormat.RGBA32, true);
            var b = Base[key];
            var rnd = new System.Random(key.GetHashCode());
            float ox = rnd.Next(1000), oy = rnd.Next(1000);
            for (int y = 0; y < N; y++)
                for (int x = 0; x < N; x++)
                {
                    // tileable: sample noise on a torus
                    float a = x / (float)N * Mathf.PI * 2, c = y / (float)N * Mathf.PI * 2;
                    float n = Mathf.PerlinNoise(ox + Mathf.Cos(a) * 3 + Mathf.Sin(c) * 2, oy + Mathf.Sin(a) * 3 + Mathf.Cos(c) * 2);
                    float g = (float)rnd.NextDouble();
                    float k = 0.86f + 0.18f * n + 0.05f * (g - 0.5f);
                    var col = b * k; col.a = 1; t.SetPixel(x, y, col);
                }
            t.Apply();
            return SaveTex(t, "T_ground_" + key);
        }

        static Material Simple(string name, Color c, float gloss = 0.2f, Color? emission = null, bool transparent = false)
        {
            Directory.CreateDirectory(GenDir);
            string path = $"{GenDir}/{name}.mat";
            var m = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (m == null) { m = new Material(Std); AssetDatabase.CreateAsset(m, path); }
            m.SetColor("_Color", c); m.SetFloat("_Glossiness", gloss);
            if (emission.HasValue)
            {
                m.EnableKeyword("_EMISSION"); m.SetColor("_EmissionColor", emission.Value);
                m.globalIlluminationFlags = MaterialGlobalIlluminationFlags.RealtimeEmissive;
            }
            if (transparent)
            {
                m.SetFloat("_Mode", 3); m.SetInt("_SrcBlend", (int)BlendMode.One); m.SetInt("_DstBlend", (int)BlendMode.OneMinusSrcAlpha);
                m.SetInt("_ZWrite", 0); m.EnableKeyword("_ALPHAPREMULTIPLY_ON"); m.renderQueue = 3000;
            }
            EditorUtility.SetDirty(m);
            return m;
        }

        // ---------------------------------------------------------------- scene
        public static void BuildScene()
        {
            var t0 = DateTime.Now;
            ConfigureImporter();
            var prefab = AssetDatabase.LoadAssetAtPath<GameObject>(FbxPath) ?? throw new Exception("FBX did not import");

            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            var city = (GameObject)PrefabUtility.InstantiatePrefab(prefab);
            city.name = "KAFD_City";
            PrefabUtility.UnpackPrefabInstance(city, PrefabUnpackMode.Completely, InteractionMode.AutomatedAction);

            // --- calibrate scale: PIF Tower must be 385 m tall
            var pif = FindDeep(city.transform, "hero_pif_tower");
            if (pif != null)
            {
                var r = pif.GetComponent<Renderer>();
                float h = r.bounds.size.y;
                if (h > 1f && Mathf.Abs(h / PifHeight - 1f) > 0.03f)
                {
                    float k = PifHeight / h;
                    Debug.Log($"KAFD: PIF tower measured {h:0.0} m; rescaling city by {k:0.####}");
                    city.transform.localScale *= k;
                }
                else Debug.Log($"KAFD: PIF tower measured {h:0.0} m (target {PifHeight}) - scale OK");
            }
            else Debug.LogWarning("KAFD: hero_pif_tower not found; scale not verified");
            Physics.SyncTransforms();   // edit-mode raycasts (venue grounding, spawn, trees) need up-to-date collider poses

            // --- geographic axes from exported reference empties (independent of handedness conversion)
            var axes = new GameObject("WorldAxes").AddComponent<WorldAxes>();
            var o = FindDeep(city.transform, "axis_origin"); var n = FindDeep(city.transform, "axis_north"); var e = FindDeep(city.transform, "axis_east");
            if (o && n && e)
            {
                axes.north = Vector3.ProjectOnPlane(n.position - o.position, Vector3.up).normalized;
                axes.east = Vector3.ProjectOnPlane(e.position - o.position, Vector3.up).normalized;
                float handed = Vector3.Dot(Vector3.Cross(axes.north, axes.east), Vector3.up);
                Debug.Log($"KAFD axes: north={axes.north} east={axes.east} (north x east . up = {handed:0.00}; expect -1 for left-handed Unity)");
            }

            // --- materials: remap every renderer's imported materials by name M_<key>
            var cache = new Dictionary<string, Material>();
            int remapped = 0;
            foreach (var r in city.GetComponentsInChildren<MeshRenderer>())
            {
                var mats = r.sharedMaterials;
                for (int i = 0; i < mats.Length; i++)
                {
                    string key = mats[i] != null ? mats[i].name.Replace("M_", "").Split(' ', '.')[0] : "concrete";
                    if (!cache.TryGetValue(key, out var m)) cache[key] = m = MakeMaterial(key);
                    mats[i] = m; remapped++;
                }
                r.sharedMaterials = mats;
                r.shadowCastingMode = ShadowCastingMode.On;
                GameObjectUtility.SetStaticEditorFlags(r.gameObject, StaticEditorFlags.BatchingStatic | StaticEditorFlags.OccluderStatic | StaticEditorFlags.OccludeeStatic | StaticEditorFlags.ReflectionProbeStatic);
            }
            Debug.Log($"KAFD: {cache.Count} materials, {remapped} slots remapped");

            // flat ground/area meshes should not create colliders that the player snags on? -> keep all; road/area are flat.
            // water must not be walkable-in-a-weird-way: make it a trigger-less but keep collider (players walk on the surface = fine for a demo)

            // --- trees: one combined mesh per kind from tree_<kind>_<i> empties
            var treeRoot = new GameObject("Trees");
            BuildTrees(city.transform, treeRoot.transform);

            // --- environment
            var sunGo = new GameObject("Sun");
            var sun = sunGo.AddComponent<Light>();
            sun.type = LightType.Directional; sun.color = new Color(1f, 0.93f, 0.82f); sun.intensity = 1.25f;
            sun.shadows = LightShadows.Soft; sun.shadowStrength = 0.85f; sun.shadowBias = 0.1f; sun.shadowNormalBias = 0.6f;
            // late-afternoon sun from the south-west (bearing 240 deg, elevation 32 deg), expressed in measured world axes
            sunGo.transform.rotation = Quaternion.LookRotation(-SafeUp(Bearing(axes, 240f), 32f, axes));
            RenderSettings.sun = sun;

            var sky = new Material(Shader.Find("Skybox/Procedural"));
            sky.SetFloat("_SunSize", 0.035f); sky.SetFloat("_AtmosphereThickness", 1.15f);
            sky.SetColor("_SkyTint", new Color(0.55f, 0.6f, 0.68f)); sky.SetColor("_GroundColor", new Color(0.62f, 0.55f, 0.46f));
            sky.SetFloat("_Exposure", 1.25f);
            AssetDatabase.CreateAsset(sky, $"{GenDir}/Sky.mat");
            RenderSettings.skybox = sky;
            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = new Color(0.62f, 0.70f, 0.82f);
            RenderSettings.ambientEquatorColor = new Color(0.66f, 0.60f, 0.52f);
            RenderSettings.ambientGroundColor = new Color(0.40f, 0.34f, 0.27f);
            RenderSettings.fog = true; RenderSettings.fogMode = FogMode.ExponentialSquared;
            RenderSettings.fogColor = new Color(0.80f, 0.76f, 0.68f); RenderSettings.fogDensity = 0.00055f; // Riyadh dust haze
            RenderSettings.defaultReflectionMode = DefaultReflectionMode.Skybox;

            var probeGo = new GameObject("ReflectionProbe");
            var probe = probeGo.AddComponent<ReflectionProbe>();
            probe.mode = ReflectionProbeMode.Realtime; probe.refreshMode = ReflectionProbeRefreshMode.OnAwake;
            probe.size = new Vector3(2400, 800, 2400); probe.resolution = 256; probe.boxProjection = false;
            probeGo.transform.position = new Vector3(0, 60, 0);

            // --- player
            Vector3 spawn = FindDeep(city.transform, "spawn_player")?.position ?? Vector3.zero;
            if (Physics.Raycast(spawn + Vector3.up * 500f, Vector3.down, out var hitS, 1000f)) spawn = hitS.point;
            var player = new GameObject("Player");
            player.transform.position = spawn + Vector3.up * 0.1f;
            if (pif != null)  // face the PIF tower
            {
                var d = pif.GetComponent<Renderer>().bounds.center - spawn; d.y = 0;
                if (d.sqrMagnitude > 1) player.transform.rotation = Quaternion.LookRotation(d);
            }
            var cc = player.AddComponent<CharacterController>();
            cc.height = 1.75f; cc.radius = 0.35f; cc.center = new Vector3(0, 0.875f, 0); cc.stepOffset = 0.45f; cc.slopeLimit = 50f; cc.skinWidth = 0.04f;
            var camGo = new GameObject("Main Camera"); camGo.tag = "MainCamera";
            camGo.transform.SetParent(player.transform, false); camGo.transform.localPosition = new Vector3(0, 1.65f, 0);
            var cam = camGo.AddComponent<Camera>();
            cam.nearClipPlane = 0.1f; cam.farClipPlane = 4000f; cam.fieldOfView = 68f; cam.allowHDR = true; cam.allowMSAA = true;
            camGo.AddComponent<AudioListener>();
            var pc = player.AddComponent<PlayerController>();
            pc.cameraPivot = camGo.transform;

            // --- venues
            var beaconMat = Simple("M_beacon", Color.white, 0.6f, Color.white);
            var vf = VenueFileFromResources();
            var venueRoot = new GameObject("Venues");
            int placed = 0;
            for (int i = 0; i < vf.venues.Count; i++)
            {
                var anchor = FindDeep(city.transform, "venue_" + i);
                if (anchor == null) continue;
                var go = new GameObject("venue");
                go.transform.SetParent(venueRoot.transform, false);
                go.transform.position = anchor.position;
                go.AddComponent<VenueMarker>().Build(vf.venues[i], i, beaconMat);
                placed++;
            }
            Debug.Log($"KAFD: placed {placed}/{vf.venues.Count} venues");

            // --- ambient pedestrians near the plaza
            var pedMat = Simple("M_pedestrian", new Color(0.92f, 0.92f, 0.9f), 0.2f);
            var abaya = Simple("M_pedestrian_dark", new Color(0.08f, 0.08f, 0.09f), 0.3f);
            var peds = new GameObject("Pedestrians");
            var rnd = new System.Random(7);
            for (int i = 0; i < 40; i++)
            {
                var p = spawn + new Vector3((float)(rnd.NextDouble() * 2 - 1) * 180, 0, (float)(rnd.NextDouble() * 2 - 1) * 180);
                if (!Physics.Raycast(p + Vector3.up * 300f, Vector3.down, out var h, 600f) || h.normal.y < 0.9f || Mathf.Abs(h.point.y - spawn.y) > 1.5f) continue;
                var body = GameObject.CreatePrimitive(PrimitiveType.Capsule);
                UnityEngine.Object.DestroyImmediate(body.GetComponent<Collider>());
                body.name = "Pedestrian"; body.transform.SetParent(peds.transform, false);
                var w = new GameObject("Walker"); w.transform.SetParent(peds.transform, false); w.transform.position = h.point;
                body.transform.SetParent(w.transform, false);
                body.transform.localScale = new Vector3(0.5f, 0.86f, 0.4f); body.transform.localPosition = new Vector3(0, 0.86f, 0);
                body.GetComponent<Renderer>().sharedMaterial = rnd.NextDouble() < 0.5 ? pedMat : abaya;
                w.AddComponent<Wanderer>();
            }

            // --- HUD + minimap
            var rt = new RenderTexture(512, 512, 16) { name = "MinimapRT" };
            AssetDatabase.CreateAsset(rt, $"{GenDir}/MinimapRT.renderTexture");
            var mmGo = new GameObject("MinimapCamera");
            var mm = mmGo.AddComponent<Camera>();
            mm.orthographic = true; mm.orthographicSize = 160f; mm.targetTexture = rt;
            mm.clearFlags = CameraClearFlags.SolidColor; mm.backgroundColor = new Color(0.74f, 0.66f, 0.54f);
            mm.nearClipPlane = 1f; mm.farClipPlane = 1500f; mm.depth = -10; mm.allowHDR = false; mm.allowMSAA = false;
            mm.cullingMask = ~0;
            var hud = new GameObject("HUD").AddComponent<GameHUD>();
            hud.player = pc; hud.minimapCam = mm; hud.minimapRT = rt;

            // --- quality defaults suitable for WebGL
            QualitySettings.shadowDistance = 450f; QualitySettings.shadowCascades = 2;
            QualitySettings.shadowResolution = ShadowResolution.High;
            QualitySettings.lodBias = 2f;

            Directory.CreateDirectory(Path.GetDirectoryName(ScenePath));
            EditorSceneManager.SaveScene(scene, ScenePath);
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) };
            AssetDatabase.SaveAssets();
            Debug.Log($"KAFD: scene saved to {ScenePath} in {(DateTime.Now - t0).TotalSeconds:0.0}s");
        }

        static Vector3 Bearing(WorldAxes ax, float deg) =>
            (ax.north * Mathf.Cos(deg * Mathf.Deg2Rad) + ax.east * Mathf.Sin(deg * Mathf.Deg2Rad)).normalized;

        static Vector3 SafeUp(Vector3 horizontal, float elevDeg, WorldAxes ax)
        {
            var hz = Vector3.ProjectOnPlane(horizontal, Vector3.up).normalized;
            return (hz * Mathf.Cos(elevDeg * Mathf.Deg2Rad) + Vector3.up * Mathf.Sin(elevDeg * Mathf.Deg2Rad)).normalized;
        }

        static VenueFile VenueFileFromResources()
        {
            var ta = AssetDatabase.LoadAssetAtPath<TextAsset>("Assets/Resources/venues.json") ?? throw new Exception("venues.json missing");
            return JsonUtility.FromJson<VenueFile>(ta.text);
        }

        static Transform FindDeep(Transform root, string name)
        {
            if (root.name == name || (root.name.StartsWith(name + ".") && root.name.Length - name.Length == 4)) return root;
            foreach (Transform c in root) { var r = FindDeep(c, name); if (r != null) return r; }
            return null;
        }

        // ---------------------------------------------------------------- trees (procedural low-poly, combined per 300 m cell)
        static void BuildTrees(Transform city, Transform parent)
        {
            var palms = new List<Vector3>(); var broads = new List<Vector3>();
            var empties = city.GetComponentsInChildren<Transform>().Where(t => t.name.StartsWith("tree_")).ToList();
            foreach (var t in empties)
            {
                var p = t.position;
                if (Physics.Raycast(p + Vector3.up * 300f, Vector3.down, out var h, 600f)) p = h.point;
                (t.name.StartsWith("tree_palm") ? palms : broads).Add(p);
            }
            foreach (var t in empties) UnityEngine.Object.DestroyImmediate(t.gameObject);

            var trunk = Simple("M_trunk", new Color(0.45f, 0.36f, 0.26f), 0.1f);
            var frond = Simple("M_frond", new Color(0.24f, 0.36f, 0.13f), 0.15f);
            var leaf = Simple("M_leaf", new Color(0.22f, 0.33f, 0.12f), 0.1f);
            var palmMesh = PalmMesh(); var broadMesh = BroadMesh();
            Directory.CreateDirectory(GenDir);
            AssetDatabase.CreateAsset(palmMesh, $"{GenDir}/palm.asset");
            AssetDatabase.CreateAsset(broadMesh, $"{GenDir}/broad.asset");
            int n = Combine("Palms", palms, palmMesh, new[] { trunk, frond }, parent, 11) + Combine("BroadTrees", broads, broadMesh, new[] { trunk, leaf }, parent, 23);
            Debug.Log($"KAFD: {palms.Count} palms + {broads.Count} broadleaf trees -> {n} combined meshes");
        }

        static int Combine(string name, List<Vector3> pts, Mesh proto, Material[] mats, Transform parent, int seed)
        {
            var rnd = new System.Random(seed);
            int made = 0;
            foreach (var cell in pts.GroupBy(p => (Mathf.FloorToInt(p.x / 300f), Mathf.FloorToInt(p.z / 300f))))
            {
                var list = cell.ToList();
                var ci = new List<CombineInstance>[proto.subMeshCount];
                for (int s = 0; s < ci.Length; s++) ci[s] = new List<CombineInstance>();
                foreach (var p in list)
                {
                    float sc = 0.8f + 0.45f * (float)rnd.NextDouble();
                    var m = Matrix4x4.TRS(p, Quaternion.Euler(0, (float)rnd.NextDouble() * 360f, 0), Vector3.one * sc);
                    for (int s = 0; s < ci.Length; s++) ci[s].Add(new CombineInstance { mesh = proto, subMeshIndex = s, transform = m });
                }
                var subs = new CombineInstance[ci.Length];
                for (int s = 0; s < ci.Length; s++)
                {
                    var part = new Mesh { indexFormat = IndexFormat.UInt32 };
                    part.CombineMeshes(ci[s].ToArray(), true, true);
                    subs[s] = new CombineInstance { mesh = part, transform = Matrix4x4.identity };
                }
                var mesh = new Mesh { indexFormat = IndexFormat.UInt32, name = $"{name}_{cell.Key.Item1}_{cell.Key.Item2}" };
                mesh.CombineMeshes(subs, false, true);
                mesh.RecalculateBounds();
                AssetDatabase.CreateAsset(mesh, $"{GenDir}/{mesh.name}.asset");
                var go = new GameObject(mesh.name);
                go.transform.SetParent(parent, false);
                go.AddComponent<MeshFilter>().sharedMesh = mesh;
                var r = go.AddComponent<MeshRenderer>(); r.sharedMaterials = mats;
                GameObjectUtility.SetStaticEditorFlags(go, StaticEditorFlags.BatchingStatic);
                made++;
            }
            return made;
        }

        // Date palm: 8-sided tapered trunk (9 m) + 12 drooping fronds. Submesh 0 trunk, 1 fronds.
        static Mesh PalmMesh()
        {
            var v = new List<Vector3>(); var t0 = new List<int>(); var t1 = new List<int>();
            const float H = 9f; const int S = 8;
            for (int ring = 0; ring <= 1; ring++)
                for (int i = 0; i < S; i++)
                {
                    float a = i * Mathf.PI * 2 / S, r = ring == 0 ? 0.28f : 0.2f;
                    v.Add(new Vector3(Mathf.Cos(a) * r, ring * H, Mathf.Sin(a) * r));
                }
            for (int i = 0; i < S; i++) { int j = (i + 1) % S; t0.AddRange(new[] { i, S + i, S + j, i, S + j, j }); }
            for (int k = 0; k < 12; k++)
            {
                float a = k * Mathf.PI * 2 / 12f + (k % 2) * 0.2f;
                var dir = new Vector3(Mathf.Cos(a), 0, Mathf.Sin(a));
                var side = Vector3.Cross(Vector3.up, dir) * 0.45f;
                var top = new Vector3(0, H, 0);
                var mid = top + dir * 2.2f + Vector3.up * (0.7f - (k % 3) * 0.3f);
                var tip = top + dir * 4.0f + Vector3.down * (1.0f + (k % 3) * 0.5f);
                int b = v.Count;
                v.AddRange(new[] { top, mid + side, mid - side, tip });
                // double-sided
                t1.AddRange(new[] { b, b + 1, b + 2, b + 1, b + 3, b + 2, b, b + 2, b + 1, b + 1, b + 2, b + 3 });
            }
            var m = new Mesh { name = "palm" };
            m.SetVertices(v); m.subMeshCount = 2; m.SetTriangles(t0, 0); m.SetTriangles(t1, 1);
            m.RecalculateNormals(); m.RecalculateBounds();
            return m;
        }

        // Broadleaf: 6-sided trunk (3 m) + icosphere-ish canopy (2 stacked octahedra, flat shaded)
        static Mesh BroadMesh()
        {
            var v = new List<Vector3>(); var t0 = new List<int>(); var t1 = new List<int>();
            const int S = 6;
            for (int ring = 0; ring <= 1; ring++)
                for (int i = 0; i < S; i++)
                {
                    float a = i * Mathf.PI * 2 / S, r = ring == 0 ? 0.22f : 0.16f;
                    v.Add(new Vector3(Mathf.Cos(a) * r, ring * 3.2f, Mathf.Sin(a) * r));
                }
            for (int i = 0; i < S; i++) { int j = (i + 1) % S; t0.AddRange(new[] { i, S + i, S + j, i, S + j, j }); }
            void Blob(Vector3 c, float rx, float ry)
            {
                const int K = 8;
                var top = c + Vector3.up * ry; var bot = c - Vector3.up * ry * 0.7f;
                for (int i = 0; i < K; i++)
                {
                    float a0 = i * Mathf.PI * 2 / K, a1 = (i + 1) * Mathf.PI * 2 / K;
                    var p0 = c + new Vector3(Mathf.Cos(a0) * rx, 0, Mathf.Sin(a0) * rx);
                    var p1 = c + new Vector3(Mathf.Cos(a1) * rx, 0, Mathf.Sin(a1) * rx);
                    int b = v.Count; v.AddRange(new[] { top, p1, p0 }); t1.AddRange(new[] { b, b + 1, b + 2 });
                    b = v.Count; v.AddRange(new[] { bot, p0, p1 }); t1.AddRange(new[] { b, b + 1, b + 2 });
                }
            }
            Blob(new Vector3(0, 4.4f, 0), 2.6f, 1.8f);
            Blob(new Vector3(0.6f, 5.4f, 0.3f), 1.7f, 1.3f);
            var m = new Mesh { name = "broad" };
            m.SetVertices(v); m.subMeshCount = 2; m.SetTriangles(t0, 0); m.SetTriangles(t1, 1);
            m.RecalculateNormals(); m.RecalculateBounds();
            return m;
        }

        // ---------------------------------------------------------------- players
        public static void BuildPlayers(BuildTarget? only = null)
        {
            string root = Path.GetFullPath(Path.Combine(Application.dataPath, "..", "Build"));
            var scenes = new[] { ScenePath };

            PlayerSettings.companyName = "KAFD Walk"; PlayerSettings.productName = "KAFD Walk";
            PlayerSettings.colorSpace = ColorSpace.Linear;
            PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Gzip;
            PlayerSettings.WebGL.decompressionFallback = true;   // works on hosts that don't send Content-Encoding
            PlayerSettings.WebGL.memorySize = 1024;
            PlayerSettings.WebGL.dataCaching = true;
            PlayerSettings.WebGL.exceptionSupport = WebGLExceptionSupport.ExplicitlyThrownExceptionsOnly;

            if (only == null || only == BuildTarget.WebGL)
            Report(BuildPipeline.BuildPlayer(new BuildPlayerOptions
            { scenes = scenes, target = BuildTarget.WebGL, locationPathName = Path.Combine(root, "WebGL"), options = BuildOptions.None }), "WebGL");

            if (only == null || only == BuildTarget.StandaloneLinux64)
            Report(BuildPipeline.BuildPlayer(new BuildPlayerOptions
            { scenes = scenes, target = BuildTarget.StandaloneLinux64, locationPathName = Path.Combine(root, "Linux", "KAFDWalk.x86_64"), options = BuildOptions.None }), "Linux64");
        }

        static void Report(UnityEditor.Build.Reporting.BuildReport r, string label)
        {
            var s = r.summary;
            Debug.Log($"KAFD BUILD {label}: {s.result} size={s.totalSize / 1048576.0:0.0} MB time={s.totalTime.TotalSeconds:0}s errors={s.totalErrors} warnings={s.totalWarnings}");
            if (s.result != UnityEditor.Build.Reporting.BuildResult.Succeeded) throw new Exception($"{label} build {s.result}");
        }
    }
}
