using UnityEngine;

namespace KAFD
{
    /// <summary>Geographic axes measured from exported reference empties (robust to FBX handedness conversion).</summary>
    public class WorldAxes : MonoBehaviour
    {
        public Vector3 north = Vector3.forward;
        public Vector3 east = Vector3.right;
        public static WorldAxes Instance { get; private set; }
        void Awake() { Instance = this; }

        /// <summary>Compass bearing in degrees (0 = north, 90 = east) of a horizontal direction.</summary>
        public float Bearing(Vector3 dir)
        {
            dir.y = 0;
            return Mathf.Atan2(Vector3.Dot(dir, east), Vector3.Dot(dir, north)) * Mathf.Rad2Deg;
        }
    }
}
