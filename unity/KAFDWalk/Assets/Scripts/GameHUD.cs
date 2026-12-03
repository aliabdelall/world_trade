using System.Collections.Generic;
using System.Linq;
using UnityEngine;

namespace KAFD
{
    /// <summary>
    /// IMGUI heads-up display (no UI packages needed):
    ///  - venue card when standing at a venue (E = visit), visited counter
    ///  - compass strip with the nearest unvisited venues
    ///  - Tab = venue directory with filters; click a row to set it as the destination, T teleports there
    ///  - minimap (top-down orthographic camera into a RenderTexture)
    /// </summary>
    public class GameHUD : MonoBehaviour
    {
        public static GameHUD Instance { get; private set; }
        public static bool PointerOverPanel { get; private set; }

        public PlayerController player;
        public Camera minimapCam;
        public RenderTexture minimapRT;

        readonly List<VenueMarker> venues = new List<VenueMarker>();
        VenueMarker current, destination;
        bool showDirectory, showHelp = true;
        string filter = "all";
        Vector2 scroll;
        GUIStyle card, title, small, big;
        float toastUntil; string toast;

        void Awake() { Instance = this; }

        void Start()
        {
            venues.AddRange(FindObjectsByType<VenueMarker>(FindObjectsSortMode.None).OrderBy(v => v.index));
            if (player == null) player = FindFirstObjectByType<PlayerController>();
        }

        public void EnterVenue(VenueMarker v) { current = v; }
        public void ExitVenue(VenueMarker v) { if (current == v) current = null; }

        void Update()
        {
            if (Input.GetKeyDown(KeyCode.Tab)) { showDirectory = !showDirectory; if (showDirectory) { Cursor.lockState = CursorLockMode.None; Cursor.visible = true; } }
            if (Input.GetKeyDown(KeyCode.H)) showHelp = !showHelp;
            if (current != null && Input.GetKeyDown(KeyCode.E) && !current.Visited)
            {
                current.MarkVisited();
                Toast($"Visited {current.data.name}  ({VisitedCount}/{venues.Count})");
                if (destination == current) destination = null;
            }
            if (destination != null && Input.GetKeyDown(KeyCode.T) && player != null)
                player.TeleportTo(destination.transform.position + destination.transform.forward * 3f);

            if (minimapCam != null && player != null)
            {
                var p = player.transform.position;
                minimapCam.transform.position = new Vector3(p.x, p.y + 600f, p.z);
                // map rotates with the player's heading (heading-up minimap)
                minimapCam.transform.rotation = Quaternion.LookRotation(Vector3.down, player.transform.forward);
            }
        }

        int VisitedCount => venues.Count(v => v.Visited);
        void Toast(string s) { toast = s; toastUntil = Time.time + 3f; }

        void Styles()
        {
            if (card != null) return;
            card = new GUIStyle(GUI.skin.box) { alignment = TextAnchor.UpperLeft, padding = new RectOffset(14, 14, 12, 12), wordWrap = true, fontSize = 14 };
            card.normal.background = Tex(new Color(0f, 0f, 0f, 0.62f)); card.normal.textColor = Color.white;
            title = new GUIStyle(GUI.skin.label) { fontSize = 22, fontStyle = FontStyle.Bold, wordWrap = true }; title.normal.textColor = Color.white;
            small = new GUIStyle(GUI.skin.label) { fontSize = 13, wordWrap = true }; small.normal.textColor = new Color(0.9f, 0.9f, 0.9f);
            big = new GUIStyle(GUI.skin.label) { fontSize = 16, fontStyle = FontStyle.Bold, alignment = TextAnchor.MiddleCenter }; big.normal.textColor = Color.white;
        }
        static Texture2D Tex(Color c) { var t = new Texture2D(1, 1); t.SetPixel(0, 0, c); t.Apply(); return t; }

        void OnGUI()
        {
            Styles();
            float W = Screen.width, H = Screen.height;
            PointerOverPanel = false;

            // crosshair
            GUI.Label(new Rect(W / 2 - 10, H / 2 - 12, 20, 24), "+", big);

            // top bar: visited + mode
            GUI.Box(new Rect(W / 2 - 210, 10, 420, 34), "", card);
            GUI.Label(new Rect(W / 2 - 210, 10, 420, 34),
                $"KAFD · visited {VisitedCount}/{venues.Count}" + (player != null && player.Flying ? "  ·  FLY MODE" : "") +
                (destination != null ? $"  ·  → {destination.data.name}" : ""), big);

            Compass(W);

            // minimap
            if (minimapRT != null)
            {
                float s = Mathf.Min(220, H * 0.3f);
                var r = new Rect(W - s - 16, H - s - 16, s, s);
                GUI.Box(new Rect(r.x - 4, r.y - 4, r.width + 8, r.height + 8), "", card);
                GUI.DrawTexture(r, minimapRT, ScaleMode.ScaleToFit, false);
                GUI.Label(new Rect(r.center.x - 6, r.center.y - 12, 20, 24), "▲", big);
            }

            // venue card
            if (current != null)
            {
                var d = current.data;
                var r = new Rect(20, H - 230, Mathf.Min(460, W - 40), 210);
                GUI.Box(r, "", card);
                GUILayout.BeginArea(new Rect(r.x + 14, r.y + 10, r.width - 28, r.height - 20));
                GUILayout.Label(d.name, title);
                if (!string.IsNullOrEmpty(d.name_ar)) GUILayout.Label(d.name_ar, small);
                GUILayout.Label(d.KindLabel, small);
                if (!string.IsNullOrEmpty(d.info)) GUILayout.Label(d.info, small);
                if (!string.IsNullOrEmpty(d.hours)) GUILayout.Label("Hours: " + d.hours, small);
                if (!string.IsNullOrEmpty(d.website)) GUILayout.Label(d.website, small);
                GUILayout.FlexibleSpace();
                GUILayout.Label(current.Visited ? "✓ Visited" : "Press E to visit", big);
                GUILayout.EndArea();
            }

            if (showDirectory) Directory(W, H);

            if (showHelp)
            {
                var r = new Rect(20, 56, 330, 176);
                GUI.Box(r, "WASD move · Mouse look (click)\nShift sprint · Space jump\nE visit venue · Tab venue directory\nT teleport to destination\nF fly mode (Space/C up/down)\nH hide help · Esc release mouse\n\nData: © OpenStreetMap contributors", card);
            }

            if (Time.time < toastUntil) { GUI.Box(new Rect(W / 2 - 220, 56, 440, 36), "", card); GUI.Label(new Rect(W / 2 - 220, 56, 440, 36), toast, big); }
        }

        void Compass(float W)
        {
            if (player == null) return;
            var cam = player.cameraPivot != null ? player.cameraPivot : player.transform;
            var ax = WorldAxes.Instance;
            float yaw = ax != null ? ax.Bearing(cam.forward) : cam.eulerAngles.y;
            var r = new Rect(W / 2 - 300, 50, 600, 30);
            GUI.Box(r, "", card);
            string[] dirs = { "N", "NE", "E", "SE", "S", "SW", "W", "NW" };
            for (int i = 0; i < 8; i++)
            {
                float a = Mathf.DeltaAngle(yaw, i * 45f);
                if (Mathf.Abs(a) < 90) GUI.Label(new Rect(r.center.x + a / 90f * 290f - 15, r.y + 3, 30, 24), dirs[i], big);
            }
            var targets = venues.Where(v => !v.Visited).OrderBy(v => (v.transform.position - player.transform.position).sqrMagnitude).Take(3).ToList();
            if (destination != null && !targets.Contains(destination)) targets.Insert(0, destination);
            foreach (var v in targets)
            {
                Vector3 d = v.transform.position - player.transform.position;
                float a = Mathf.DeltaAngle(yaw, ax != null ? ax.Bearing(d) : Mathf.Atan2(d.x, d.z) * Mathf.Rad2Deg);
                if (Mathf.Abs(a) > 90) continue;
                var prev = GUI.color; GUI.color = v.data.KindColor;
                GUI.Label(new Rect(r.center.x + a / 90f * 290f - 80, r.y + 26, 160, 22), $"● {Short(v.data.name)} {d.magnitude:0}m", small);
                GUI.color = prev;
            }
        }
        static string Short(string s) => s.Length > 16 ? s.Substring(0, 15) + "…" : s;

        void Directory(float W, float H)
        {
            var r = new Rect(W / 2 - 330, 100, 660, H - 180);
            PointerOverPanel = r.Contains(Event.current.mousePosition);
            GUI.Box(r, "", card);
            GUILayout.BeginArea(new Rect(r.x + 12, r.y + 10, r.width - 24, r.height - 20));
            GUILayout.Label("KAFD venue directory", title);
            GUILayout.BeginHorizontal();
            foreach (var f in new[] { "all", "food", "shop", "bank", "place_of_worship", "station", "landmark" })
                if (GUILayout.Toggle(filter == f, f == "place_of_worship" ? "mosque" : f, "Button")) filter = f;
            GUILayout.EndHorizontal();
            scroll = GUILayout.BeginScrollView(scroll);
            foreach (var v in venues.Where(Match).OrderBy(v => (v.transform.position - player.transform.position).sqrMagnitude))
            {
                float dist = (v.transform.position - player.transform.position).magnitude;
                if (GUILayout.Button($"{(v.Visited ? "✓" : "  ")}  {v.data.name}   ·   {v.data.KindLabel}   ·   {dist:0} m", GUI.skin.button))
                { destination = v; Toast($"Destination: {v.data.name} (press T to teleport)"); }
            }
            GUILayout.EndScrollView();
            GUILayout.Label("Click a venue to set it as destination. Tab closes.", small);
            GUILayout.EndArea();
        }

        bool Match(VenueMarker v)
        {
            if (filter == "all") return true;
            if (filter == "food") return v.data.kind == "cafe" || v.data.kind == "restaurant" || v.data.kind == "fast_food";
            return v.data.kind == filter;
        }
    }
}
