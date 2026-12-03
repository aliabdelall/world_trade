using UnityEngine;

namespace KAFD
{
    /// <summary>
    /// First-person walker on a CharacterController.
    /// WASD / arrows move, mouse looks (click to capture the cursor, Esc releases), Shift sprints, Space jumps,
    /// F toggles a "fly" debug mode for scouting the towers. Gravity, step offset and slope limit come from
    /// the CharacterController, so the player can climb kerbs and stairs and stands on skywalks.
    /// </summary>
    [RequireComponent(typeof(CharacterController))]
    public class PlayerController : MonoBehaviour
    {
        public float walkSpeed = 4.2f;
        public float sprintSpeed = 9.0f;
        public float flySpeed = 45f;
        public float jumpHeight = 1.1f;
        public float gravity = -19.6f;
        public float mouseSensitivity = 2.2f;
        public Transform cameraPivot;

        public bool Flying { get; private set; }
        public float Speed { get; private set; }

        CharacterController cc;
        float pitch, yaw, vy;
        Vector3 lastPos;

        void Awake()
        {
            cc = GetComponent<CharacterController>();
            if (cameraPivot == null && Camera.main != null) cameraPivot = Camera.main.transform;
            yaw = transform.eulerAngles.y;
            lastPos = transform.position;
        }

        void Update()
        {
            // cursor capture (WebGL requires a user gesture, i.e. a click)
            if (Input.GetMouseButtonDown(0) && !GameHUD.PointerOverPanel) { Cursor.lockState = CursorLockMode.Locked; Cursor.visible = false; }
            if (Input.GetKeyDown(KeyCode.Escape)) { Cursor.lockState = CursorLockMode.None; Cursor.visible = true; }
            if (Input.GetKeyDown(KeyCode.F)) { Flying = !Flying; vy = 0; }

            if (Cursor.lockState == CursorLockMode.Locked)
            {
                yaw += Input.GetAxis("Mouse X") * mouseSensitivity;
                pitch = Mathf.Clamp(pitch - Input.GetAxis("Mouse Y") * mouseSensitivity, -85f, 85f);
            }
            // keyboard look fallback (Q/E) for touchpads
            yaw += (Input.GetKey(KeyCode.E) ? 1 : 0) * 90f * Time.deltaTime - (Input.GetKey(KeyCode.Q) ? 1 : 0) * 90f * Time.deltaTime;
            transform.rotation = Quaternion.Euler(0, yaw, 0);
            if (cameraPivot != null) cameraPivot.localRotation = Quaternion.Euler(pitch, 0, 0);

            Vector3 input = new Vector3(Input.GetAxisRaw("Horizontal"), 0, Input.GetAxisRaw("Vertical"));
            input = Vector3.ClampMagnitude(input, 1f);

            if (Flying)
            {
                Vector3 dir = (cameraPivot != null ? cameraPivot.forward : transform.forward) * input.z + transform.right * input.x;
                if (Input.GetKey(KeyCode.Space)) dir += Vector3.up;
                if (Input.GetKey(KeyCode.LeftControl) || Input.GetKey(KeyCode.C)) dir -= Vector3.up;
                float s = flySpeed * (Input.GetKey(KeyCode.LeftShift) ? 3f : 1f);
                cc.Move(dir * s * Time.deltaTime);
            }
            else
            {
                float s = Input.GetKey(KeyCode.LeftShift) ? sprintSpeed : walkSpeed;
                Vector3 move = transform.TransformDirection(input) * s;
                if (cc.isGrounded)
                {
                    vy = -2f;
                    if (Input.GetKeyDown(KeyCode.Space)) vy = Mathf.Sqrt(2f * jumpHeight * -gravity);
                }
                vy += gravity * Time.deltaTime;
                move.y = vy;
                cc.Move(move * Time.deltaTime);
            }

            // safety net: never fall through the world
            if (transform.position.y < -20f) { cc.enabled = false; transform.position = new Vector3(transform.position.x, 3f, transform.position.z); cc.enabled = true; vy = 0; }

            Speed = (transform.position - lastPos).magnitude / Mathf.Max(Time.deltaTime, 1e-4f);
            lastPos = transform.position;
        }

        public void TeleportTo(Vector3 groundPos)
        {
            cc.enabled = false;
            transform.position = groundPos + Vector3.up * 1.2f;
            cc.enabled = true;
            vy = 0;
        }
    }
}
