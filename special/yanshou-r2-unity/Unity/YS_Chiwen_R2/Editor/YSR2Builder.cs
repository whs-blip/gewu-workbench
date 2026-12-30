#if UNITY_EDITOR
using System;
using System.IO;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;

namespace C201.RidgeBeast.Editor
{
    internal static class YSR2Builder
    {
        const string Label = "YS_Chiwen_R2";
        const string Menu = "Assets/C201/Build R2 Prefab";
        static readonly string[] Parts = {
            "YS01_Crest", "YS02_Watcher", "YS03_Haunch", "YS04_Dragon", "YS05_Jaw"
        };

        [MenuItem(Menu, true)]
        static bool ValidSelection()
        {
            return Path.GetFileName(AssetDatabase.GetAssetPath(Selection.activeObject)) == Label + ".fbx";
        }

        static Texture2D Read(string folder, string name)
        {
            string path = folder + "/Textures/YS_" + name + ".png";
            var importer = AssetImporter.GetAtPath(path) as TextureImporter;
            if (importer == null) throw new FileNotFoundException(path);
            bool normal = name == "Normal";
            importer.textureType = normal ? TextureImporterType.NormalMap : TextureImporterType.Default;
            importer.sRGBTexture = name == "BaseColor";
            importer.maxTextureSize = 4096;
            importer.mipmapEnabled = true;
            importer.wrapMode = TextureWrapMode.Clamp;
            importer.filterMode = FilterMode.Trilinear;
            importer.anisoLevel = 4;
            importer.alphaIsTransparency = false;
            if (normal) importer.convertToNormalmap = false;
            importer.alphaSource = name == "Mask" ? TextureImporterAlphaSource.FromInput : TextureImporterAlphaSource.None;
            importer.SaveAndReimport();
            var map = AssetDatabase.LoadAssetAtPath<Texture2D>(path);
            if (!map) throw new InvalidDataException(path);
            return map;
        }

        static void Set(Material m, string name, float value)
        {
            if (m.HasProperty(name)) m.SetFloat(name, value);
        }

        static Material Glaze(string folder)
        {
            var pipeline = GraphicsSettings.currentRenderPipeline;
            string type = pipeline == null ? "" : pipeline.GetType().Name;
            bool builtin = pipeline == null;
            bool hd = type.Contains("HDRenderPipeline");
            bool urp = type.Contains("UniversalRenderPipeline");
            if (!builtin && !hd && !urp)
                throw new NotSupportedException("Custom render pipeline. Please assign the three R2 maps manually.");
            string shaderName = builtin ? "Standard" : hd ? "HDRP/Lit" : "Universal Render Pipeline/Lit";
            var shader = Shader.Find(shaderName);
            if (!shader) throw new InvalidOperationException("Cannot find shader " + shaderName);
            var color = Read(folder, "BaseColor");
            var normal = Read(folder, "Normal");
            var mask = Read(folder, "Mask");
            var m = new Material(shader) { name = "YS_R2_Glaze" };
            m.SetColor(builtin ? "_Color" : "_BaseColor", Color.white);
            m.SetTexture(builtin ? "_MainTex" : hd ? "_BaseColorMap" : "_BaseMap", color);
            m.SetTexture(hd ? "_NormalMap" : "_BumpMap", normal);
            m.SetTexture(hd ? "_MaskMap" : "_MetallicGlossMap", mask);
            Set(m, "_Metallic", 0f);
            Set(m, "_Smoothness", 1f);
            Set(m, "_GlossMapScale", 1f);
            Set(m, "_SmoothnessTextureChannel", 0f);
            Set(m, "_SmoothnessRemapMin", 0f);
            Set(m, "_SmoothnessRemapMax", 1f);
            Set(m, hd ? "_NormalScale" : "_BumpScale", 1f);
            m.EnableKeyword("_NORMALMAP");
            m.EnableKeyword(hd ? "_MASKMAP" : builtin ? "_METALLICGLOSSMAP" : "_METALLICSPECGLOSSMAP");
            if (hd)
            {
                Set(m, "_NormalMapSpace", 0f);
                Set(m, "_CoatMask", .13f);
                m.EnableKeyword("_NORMALMAP_TANGENT_SPACE");
                m.EnableKeyword("_MATERIAL_FEATURE_CLEAR_COAT");
            }
            else
            {
                if (urp) Set(m, "_WorkflowMode", 1f);
                m.SetTexture("_OcclusionMap", mask);
                Set(m, "_OcclusionStrength", .8f);
                m.EnableKeyword("_OCCLUSIONMAP");
            }
            return m;
        }

        [MenuItem(Menu, false, 1880)]
        static void Build()
        {
            if (!ValidSelection()) return;
            string path = AssetDatabase.GetAssetPath(Selection.activeObject);
            string folder = path.Substring(0, path.LastIndexOf('/'));
            var importer = AssetImporter.GetAtPath(path) as ModelImporter;
            if (!importer) throw new InvalidDataException(path);
            importer.meshCompression = ModelImporterMeshCompression.Off;
            importer.indexFormat = ModelImporterIndexFormat.Auto;
            importer.weldVertices = false;
            importer.importNormals = ModelImporterNormals.Import;
            importer.importTangents = ModelImporterTangents.Import;
            importer.importAnimation = false;
            importer.isReadable = false;
            importer.SaveAndReimport();
            var material = Glaze(folder);
            var model = AssetDatabase.LoadAssetAtPath<GameObject>(path);
            if (!model || model.GetComponentsInChildren<MeshRenderer>(true).Length != Parts.Length)
                throw new InvalidDataException("Select the original five-piece R2 FBX.");
            var preview = EditorSceneManager.NewPreviewScene();
            try
            {
                var instance = (GameObject)PrefabUtility.InstantiatePrefab(model, preview);
                PrefabUtility.UnpackPrefabInstance(instance, PrefabUnpackMode.Completely, InteractionMode.AutomatedAction);
                instance.name = Label;
                var nodes = new Transform[Parts.Length];
                for (int i = 0; i < Parts.Length; i++)
                {
                    nodes[i] = instance.transform.Find(Parts[i]);
                    if (!nodes[i] || !nodes[i].GetComponent<MeshRenderer>())
                        throw new InvalidDataException("Missing R2 mesh " + Parts[i]);
                    nodes[i].GetComponent<MeshRenderer>().sharedMaterial = material;
                }
                instance.AddComponent<YSR2Assembly>().Bind(nodes);
                var guid = AssetDatabase.CreateFolder(folder, "R2_Prefab");
                string output = AssetDatabase.GUIDToAssetPath(guid);
                if (string.IsNullOrEmpty(output)) throw new IOException("Failed to create prefab folder.");
                AssetDatabase.CreateAsset(material, output + "/" + material.name + ".mat");
                var prefab = PrefabUtility.SaveAsPrefabAsset(instance, output + "/" + Label + ".prefab");
                if (!prefab) throw new IOException("Failed to save R2 prefab.");
                Selection.activeObject = prefab;
                EditorGUIUtility.PingObject(prefab);
            }
            finally
            {
                EditorSceneManager.ClosePreviewScene(preview);
                if (material && !EditorUtility.IsPersistent(material)) UnityEngine.Object.DestroyImmediate(material);
            }
        }
    }

    [CustomEditor(typeof(YSR2Assembly))]
    internal sealed class YSR2Inspector : UnityEditor.Editor
    {
        static readonly string[] Labels = { "01  卷脊", "02  回首小兽", "03  肩腹", "04  主兽", "05  下颌" };

        static void Change(YSR2Assembly a, Action action)
        {
            var parts = new UnityEngine.Object[YSR2Assembly.Count];
            for (int i = 0; i < parts.Length; i++) parts[i] = a.GetPart(i + 1);
            if (!Application.isPlaying) Undo.RecordObjects(parts, "R2 分块拆装");
            action();
            if (!Application.isPlaying)
                foreach (var part in parts)
                    if (PrefabUtility.IsPartOfPrefabInstance(part))
                        PrefabUtility.RecordPrefabInstancePropertyModifications(part);
        }

        public override void OnInspectorGUI()
        {
            var a = (YSR2Assembly)target;
            if (!a.IsBound || EditorUtility.IsPersistent(a))
            {
                EditorGUILayout.HelpBox("在场景中选中已生成的檐兽 Prefab 实例，即可预览拆装。", MessageType.Info);
                return;
            }
            EditorGUILayout.BeginHorizontal();
            if (GUILayout.Button("全部复位")) Change(a, a.RestoreAll);
            if (GUILayout.Button("整体展开")) Change(a, () => a.SetExploded(1f));
            EditorGUILayout.EndHorizontal();
            EditorGUILayout.Space();
            EditorGUILayout.LabelField("单件预览", EditorStyles.boldLabel);
            EditorGUILayout.LabelField("从整体展开切到单件时，请先全部复位。", EditorStyles.wordWrappedMiniLabel);
            for (int i = 0; i < Labels.Length; i++)
            {
                int id = i + 1;
                EditorGUILayout.BeginHorizontal();
                EditorGUILayout.LabelField(Labels[i], GUILayout.MinWidth(72));
                if (GUILayout.Button("移出", GUILayout.Width(50))) Change(a, () => a.DetachPart(id));
                if (GUILayout.Button("复位", GUILayout.Width(50))) Change(a, () => a.SnapPart(id));
                EditorGUILayout.EndHorizontal();
            }
        }
    }
}
#endif
