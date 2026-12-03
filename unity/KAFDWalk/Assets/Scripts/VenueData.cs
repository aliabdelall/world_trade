using System;
using System.Collections.Generic;
using UnityEngine;

namespace KAFD
{
    /// <summary>One point of interest exported from OpenStreetMap (see Assets/Resources/venues.json).</summary>
    [Serializable]
    public class VenueData
    {
        public string name;
        public string name_ar;
        public string kind;      // cafe, restaurant, shop, bank, place_of_worship, station, landmark, ...
        public string subtype;   // shop type / cuisine / religion
        public string hours;     // OSM opening_hours, raw
        public string website;
        public string osm;       // e.g. node/123
        public string info;      // curated text for landmarks

        public string KindLabel
        {
            get
            {
                switch (kind)
                {
                    case "cafe": return "Café";
                    case "restaurant": return "Restaurant";
                    case "fast_food": return "Fast food";
                    case "shop": return string.IsNullOrEmpty(subtype) ? "Shop" : "Shop · " + subtype.Replace('_', ' ');
                    case "bank": return "Bank";
                    case "place_of_worship": return "Mosque / prayer area";
                    case "station": return "Metro / monorail station";
                    case "landmark": return "Landmark";
                    case "conference_centre": return "Conference centre";
                    case "cinema": return "Cinema";
                    case "pharmacy": return "Pharmacy";
                    default: return string.IsNullOrEmpty(kind) ? "Venue" : kind.Replace('_', ' ');
                }
            }
        }

        public Color KindColor
        {
            get
            {
                switch (kind)
                {
                    case "cafe": case "restaurant": case "fast_food": return new Color(1.0f, 0.55f, 0.15f);
                    case "shop": return new Color(0.85f, 0.25f, 0.75f);
                    case "bank": return new Color(0.2f, 0.75f, 0.35f);
                    case "place_of_worship": return new Color(0.95f, 0.85f, 0.4f);
                    case "station": return new Color(0.2f, 0.6f, 1.0f);
                    case "landmark": return new Color(1.0f, 0.95f, 0.95f);
                    default: return new Color(0.6f, 0.9f, 0.95f);
                }
            }
        }
    }

    [Serializable]
    public class VenueFile
    {
        public List<VenueData> venues = new List<VenueData>();
        public string source;
        public float crop_half_m;
        public float pif_height_m;

        public static VenueFile Load()
        {
            var ta = Resources.Load<TextAsset>("venues");
            return ta == null ? new VenueFile() : JsonUtility.FromJson<VenueFile>(ta.text);
        }
    }
}
