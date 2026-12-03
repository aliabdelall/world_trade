using UnityEngine;

namespace KAFD
{
    /// <summary>
    /// Floating beacon at a venue entrance. A trigger sphere detects the player; the HUD shows the venue card and
    /// pressing E "visits" it (tracked in GameHUD, persisted in PlayerPrefs).
    /// </summary>
    public class VenueMarker : MonoBehaviour
    {
        public VenueData data;
        public int index;
        public float triggerRadius = 6f;

        [SerializeField] Transform beacon;
        Renderer beaconRenderer;
        float phase;

        public bool Visited => PlayerPrefs.GetInt("visited_" + data.osm, 0) == 1;

        public void Build(VenueData d, int i, Material beaconMat)
        {
            data = d; index = i; phase = i * 0.37f;
            gameObject.name = "Venue_" + i + "_" + d.name;

            // ground the marker: raycast down from above to find the walkable surface (plaza, podium roof or skywalk)
            // OSM points often sit inside a building footprint -> the first hit is a roof. Then search outward
            // (rings of 4 m, 16 directions, up to 80 m) for the nearest street-level surface: the building entrance side.
            float baseY = transform.position.y;
            if (Physics.Raycast(transform.position + Vector3.up * 400f, Vector3.down, out var hit, 800f))
            {
                if (hit.point.y - baseY < 6f) transform.position = hit.point;
                else
                {
                    bool found = false;
                    for (float r = 4f; r <= 80f && !found; r += 4f)
                        for (int k = 0; k < 16 && !found; k++)
                        {
                            float a = k * Mathf.PI / 8f;
                            var p = transform.position + new Vector3(Mathf.Cos(a) * r, 0, Mathf.Sin(a) * r);
                            if (Physics.Raycast(p + Vector3.up * 400f, Vector3.down, out var h2, 800f) && h2.point.y - baseY < 6f && h2.normal.y > 0.8f)
                            { transform.position = h2.point; found = true; }
                        }
                    if (!found) transform.position = hit.point;
                }
            }

            var col = gameObject.AddComponent<SphereCollider>();
            col.isTrigger = true; col.radius = triggerRadius; col.center = Vector3.up * 1.5f;

            var go = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            Object.DestroyImmediate(go.GetComponent<Collider>());
            go.name = "Beacon";
            go.transform.SetParent(transform, false);
            go.transform.localScale = new Vector3(0.6f, d.kind == "landmark" ? 6f : 2.2f, 0.6f);
            go.transform.localPosition = Vector3.up * (go.transform.localScale.y + 0.3f);
            beacon = go.transform;
            beaconRenderer = go.GetComponent<Renderer>();
            beaconRenderer.sharedMaterial = beaconMat;

            var ring = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            Object.DestroyImmediate(ring.GetComponent<Collider>());
            ring.name = "Ring";
            ring.transform.SetParent(transform, false);
            ring.transform.localScale = new Vector3(triggerRadius * 2f, 0.02f, triggerRadius * 2f);
            ring.transform.localPosition = Vector3.up * 0.05f;
            ring.GetComponent<Renderer>().sharedMaterial = beaconMat;
        }

        // MaterialPropertyBlocks are not serialized into scenes, so per-venue colours are applied at runtime.
        void Start()
        {
            if (beacon == null) beacon = transform.Find("Beacon");
            var ring = transform.Find("Ring");
            if (beacon != null)
            {
                beaconRenderer = beacon.GetComponent<Renderer>();
                var mpb = new MaterialPropertyBlock();
                mpb.SetColor("_Color", data.KindColor);
                mpb.SetColor("_EmissionColor", data.KindColor * 2.2f);
                beaconRenderer.SetPropertyBlock(mpb);
            }
            if (ring != null)
            {
                var mpb2 = new MaterialPropertyBlock();
                mpb2.SetColor("_Color", data.KindColor * 0.8f);
                mpb2.SetColor("_EmissionColor", data.KindColor * 0.5f);
                ring.GetComponent<Renderer>().SetPropertyBlock(mpb2);
            }
        }

        void Update()
        {
            if (beacon == null) return;
            float t = Time.time + phase;
            beacon.localRotation = Quaternion.Euler(0, t * 40f, 0);
            float s = Visited ? 0.5f : 1f;
            beacon.localScale = new Vector3(0.6f * s, beacon.localScale.y, 0.6f * s);
        }

        void OnTriggerEnter(Collider other) { if (other.GetComponent<PlayerController>()) GameHUD.Instance?.EnterVenue(this); }
        void OnTriggerExit(Collider other) { if (other.GetComponent<PlayerController>()) GameHUD.Instance?.ExitVenue(this); }

        public void MarkVisited()
        {
            PlayerPrefs.SetInt("visited_" + data.osm, 1);
            PlayerPrefs.Save();
        }
    }
}
