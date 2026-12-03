using UnityEngine;

namespace KAFD
{
    /// <summary>Ambient pedestrian: walks between random reachable points near its home, avoiding walls with ray probes.</summary>
    public class Wanderer : MonoBehaviour
    {
        public Vector3 home;
        public float radius = 60f;
        public float speed = 1.3f;
        Vector3 target;
        float wait;

        void Start() { home = transform.position; speed *= Random.Range(0.8f, 1.25f); Pick(); }

        void Pick()
        {
            for (int i = 0; i < 10; i++)
            {
                var c = Random.insideUnitCircle * radius;
                var p = home + new Vector3(c.x, 0, c.y);
                if (Physics.Raycast(p + Vector3.up * 50f, Vector3.down, out var hit, 120f) && hit.normal.y > 0.8f && Mathf.Abs(hit.point.y - home.y) < 1.5f)
                { target = hit.point; return; }
            }
            target = home;
        }

        void Update()
        {
            if (wait > 0) { wait -= Time.deltaTime; return; }
            Vector3 to = target - transform.position; to.y = 0;
            if (to.magnitude < 0.6f) { wait = Random.Range(1f, 6f); Pick(); return; }
            Vector3 dir = to.normalized;
            if (Physics.Raycast(transform.position + Vector3.up * 1f, dir, 1.5f)) { Pick(); return; }
            transform.rotation = Quaternion.Slerp(transform.rotation, Quaternion.LookRotation(dir), 5f * Time.deltaTime);
            transform.position += dir * speed * Time.deltaTime;
            if (Physics.Raycast(transform.position + Vector3.up * 2f, Vector3.down, out var g, 5f)) transform.position = new Vector3(transform.position.x, g.point.y, transform.position.z);
        }
    }
}
