using System;
using UnityEngine;

namespace C201.RidgeBeast
{
    /// <summary>R2 五块檐兽。编号从 1 到 5。仅在调用时更改姿态。</summary>
    [DisallowMultipleComponent]
    [AddComponentMenu("C201/Yanshou R2 Assembly")]
    public sealed class YSR2Assembly : MonoBehaviour
    {
        public const int Count = 5;
        [Serializable]
        private struct Joint
        {
            public Transform node;
            public Vector3 position, scale, pull, spread;
            public Quaternion rotation;
        }

        [SerializeField, HideInInspector] Joint[] joints;
        public bool IsBound
        {
            get
            {
                if (joints == null || joints.Length != Count) return false;
                foreach (Joint j in joints) if (!j.node) return false;
                return true;
            }
        }

        // Derive the importer's signed local axes and unit scale from four pivots.
        // All motion vectors below use the original Blender coordinates in mm.
        static Matrix4x4 Frame(Vector3[] points)
        {
            var frame = Matrix4x4.identity;
            for (int k = 0; k < 3; k++) frame.SetColumn(k, points[k + 2] - points[1]);
            return frame;
        }

        public void Bind(Transform[] nodes)
        {
            if (nodes == null || nodes.Length != Count) throw new ArgumentException("Expected 5 parts.");
            var local = new Vector3[Count];
            for (int k = 0; k < Count; k++)
            {
                if (!nodes[k] || nodes[k].parent != transform)
                    throw new ArgumentException("Every part must be a direct child of this root.");
                local[k] = nodes[k].localPosition;
            }
            var reference = new Vector3[] {
                new Vector3(-6.016411f,-3.843712f,65.849252f),
                new Vector3(-24.396667f,-4.222700f,38.797103f),
                new Vector3(-6.872046f,-7.219864f,21.803889f),
                new Vector3(13.724551f,-8.190749f,29.308831f),
                new Vector3(41.550118f,-6.678088f,14.171159f)
            };
            var basis = Frame(local) * Frame(reference).inverse;
            var across = local[1] - local[0];
            if (across.sqrMagnitude < 1e-12f ||
                (basis.MultiplyVector(reference[1] - reference[0]) - across).magnitude > .001f * across.magnitude)
                throw new ArgumentException("Expected the five original R2 pivots in order.");
            var pull = new Vector3[] {
                new Vector3(-14,0,31), new Vector3(0,-52,0), new Vector3(-76,0,-49),
                new Vector3(0,-52,-7), new Vector3(45,0,-18)
            };
            var spread = new Vector3[] {
                new Vector3(-14,0,31), new Vector3(-8,0,16), new Vector3(-2,0,2),
                new Vector3(26,0,-5), new Vector3(45,0,-18)
            };
            joints = new Joint[Count];
            for (int k = 0; k < Count; k++)
            {
                joints[k] = new Joint {
                    node = nodes[k], position = local[k],
                    rotation = nodes[k].localRotation, scale = nodes[k].localScale,
                    pull = basis.MultiplyVector(pull[k]), spread = basis.MultiplyVector(spread[k])
                };
            }
        }

        Joint FindJoint(int id)
        {
            if (id < 1 || id > Count) throw new ArgumentOutOfRangeException(nameof(id));
            if (joints == null || joints.Length != Count || !joints[id - 1].node)
                throw new InvalidOperationException("Use the generated R2 prefab or call Bind first.");
            return joints[id - 1];
        }

        static void Place(Transform parent, Joint j, Vector3 offset)
        {
            if (j.node.parent != parent) j.node.SetParent(parent, false);
            j.node.localPosition = j.position + offset;
            j.node.localRotation = j.rotation;
            j.node.localScale = j.scale;
        }

        public Transform GetPart(int id) { return FindJoint(id).node; }
        public Vector3 GetHomeWorldPosition(int id) { return transform.TransformPoint(FindJoint(id).position); }

        // 单件滑动。其余四块保持当前位置。
        public void SetPart(int id, float amount)
        {
            Joint j = FindJoint(id);
            Place(transform, j, j.pull * Mathf.Clamp01(amount));
        }

        public void DetachPart(int id) { SetPart(id, 1f); }
        public void SnapPart(int id) { SetPart(id, 0f); }

        // 可选的自由抓取。保留世界姿态，手柄负责后续移动。
        public void TakePart(int id, Transform hand)
        {
            Transform part = GetPart(id);
            if (!hand || hand == part || hand.IsChildOf(part)) throw new ArgumentException("Invalid grab target.");
            part.SetParent(hand, true);
        }

        public bool TrySnap(int id, float worldRange)
        {
            if (worldRange < 0f || Vector3.Distance(GetPart(id).position, GetHomeWorldPosition(id)) > worldRange)
                return false;
            SnapPart(id);
            return true;
        }

        // 整体展开独立于单件滑动。0 为原位，1 为完全展开。
        public void SetExploded(float amount)
        {
            float t = Mathf.Clamp01(amount);
            for (int id = 1; id <= Count; id++)
            {
                Joint j = FindJoint(id);
                Place(transform, j, j.spread * t);
            }
        }

        public void RestoreAll() { SetExploded(0f); }
    }
}
