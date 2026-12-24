// SPDX-License-Identifier: AGPL-3.0-or-later

use crate::user_flags::{USER_FLAG_STAFF, visible_user_flags};
use serde::{Deserialize, Serialize};

pub const FLUXER_SYSTEM_USER_ID: i64 = 0;
pub const FLUXER_SYSTEM_DISCRIMINATOR: i32 = 0;
const UPSTREAM_INSTANCE_NAME: &str = "Fluxer";
const LEGACY_MENTION_FLAGS_MASK: i32 = 0b11;

pub fn default_instance_name() -> String {
    UPSTREAM_INSTANCE_NAME.to_owned()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ApiUserPartial {
    pub id: String,
    pub username: String,
    pub discriminator: String,
    pub global_name: Option<String>,
    pub avatar: Option<String>,
    pub avatar_color: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bot: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub system: Option<bool>,
    pub flags: i32,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub mention_flags: Option<i32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub mention_reply_flags: Option<i32>,
    #[serde(flatten, default)]
    pub cosmetics: PartialCosmetics,
}

/// Fork RFBJ (PRD-001 F1): display name font, effect and colors, as the API sends them.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct DisplayNameStyles {
    pub font_id: i32,
    pub effect_id: i32,
    pub colors: Vec<i32>,
}

/// Fork RFBJ (PRD-001 F1): cosmetics carried by partial users. Unset fields are omitted.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct PartialCosmetics {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub avatar_decoration_id: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub nameplate_id: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub display_name_styles: Option<DisplayNameStyles>,
}

/// Fork RFBJ (PRD-001 F1): the cosmetic columns of `users` read for partials.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct CosmeticColumns {
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "optional_i64_from_number_or_string"
    )]
    pub avatar_decoration_id: Option<i64>,
    #[serde(
        default,
        skip_serializing_if = "Option::is_none",
        deserialize_with = "optional_i64_from_number_or_string"
    )]
    pub nameplate_id: Option<i64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub display_name_font: Option<i32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub display_name_effect: Option<i32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub display_name_color_1: Option<i32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub display_name_color_2: Option<i32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub display_name_color_3: Option<i32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub display_name_color_4: Option<i32>,
}

fn optional_i64_from_number_or_string<'de, D>(deserializer: D) -> Result<Option<i64>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    #[derive(Deserialize)]
    #[serde(untagged)]
    enum Lenient {
        Number(i64),
        Text(String),
    }
    match Option::<Lenient>::deserialize(deserializer)? {
        None => Ok(None),
        Some(Lenient::Number(value)) => Ok(Some(value)),
        Some(Lenient::Text(value)) => value.parse::<i64>().map(Some).map_err(serde::de::Error::custom),
    }
}

impl CosmeticColumns {
    /// Same shape as `partialCosmeticWire` in the API (`fluxer_api/src/api/user/CosmeticMappers.ts`).
    pub fn to_wire(&self) -> PartialCosmetics {
        let colors: Vec<i32> = [
            self.display_name_color_1,
            self.display_name_color_2,
            self.display_name_color_3,
            self.display_name_color_4,
        ]
            .into_iter()
            .flatten()
            .collect();
        let has_styles = self.display_name_font.is_some()
            || self.display_name_effect.is_some()
            || !colors.is_empty();
        PartialCosmetics {
            avatar_decoration_id: self.avatar_decoration_id.map(|id| id.to_string()),
            nameplate_id: self.nameplate_id.map(|id| id.to_string()),
            display_name_styles: has_styles.then(|| DisplayNameStyles {
                font_id: self.display_name_font.unwrap_or(0),
                effect_id: self.display_name_effect.unwrap_or(0),
                colors,
            }),
        }
    }
}

pub struct UserPartialFields {
    pub user_id: i64,
    pub username: String,
    pub discriminator: i32,
    pub global_name: Option<String>,
    pub avatar_hash: Option<String>,
    pub avatar_color: Option<i32>,
    pub bot: Option<bool>,
    pub system: Option<bool>,
    pub flags: Option<i64>,
    pub hidden_profile_badges: Vec<String>,
    pub mention_flags: Option<i32>,
    pub cosmetics: CosmeticColumns,
}

impl From<UserPartialFields> for ApiUserPartial {
    fn from(partial: UserPartialFields) -> Self {
        if partial.user_id == FLUXER_SYSTEM_USER_ID {
            return fluxer_system_user(partial.username);
        }
        Self {
            id: partial.user_id.to_string(),
            username: partial.username,
            discriminator: format!("{:04}", partial.discriminator),
            global_name: partial.global_name,
            avatar: partial.avatar_hash,
            avatar_color: partial.avatar_color,
            bot: partial.bot.filter(|bot| *bot),
            system: partial.system.filter(|system| *system),
            flags: visible_user_flags(
                partial.flags.unwrap_or_default(),
                &partial.hidden_profile_badges,
            ),
            mention_flags: partial
                .mention_flags
                .map(|flags| flags & LEGACY_MENTION_FLAGS_MASK)
                .filter(|flags| *flags != 0),
            mention_reply_flags: partial.mention_flags.filter(|flags| *flags != 0),
            cosmetics: partial.cosmetics.to_wire(),
        }
    }
}

pub fn fluxer_system_user(instance_name: String) -> ApiUserPartial {
    ApiUserPartial {
        id: FLUXER_SYSTEM_USER_ID.to_string(),
        username: instance_name,
        discriminator: format!("{:04}", FLUXER_SYSTEM_DISCRIMINATOR),
        global_name: None,
        avatar: None,
        avatar_color: None,
        bot: Some(true),
        system: Some(true),
        flags: USER_FLAG_STAFF as i32,
        mention_flags: None,
        mention_reply_flags: None,
        cosmetics: PartialCosmetics::default(),
    }
}

#[cfg(test)]
mod cosmetic_tests {
    use super::*;

    #[test]
    fn ids_read_from_numbers_or_strings() {
        let columns: CosmeticColumns =
            serde_json::from_value(serde_json::json!({"avatar_decoration_id": "42", "nameplate_id": 7, "display_name_font": null}))
                .unwrap();
        assert_eq!(columns.avatar_decoration_id, Some(42));
        assert_eq!(columns.nameplate_id, Some(7));
        assert_eq!(columns.display_name_font, None);
    }

    #[test]
    fn unset_cosmetics_add_no_fields() {
        let wire = serde_json::to_value(CosmeticColumns::default().to_wire()).unwrap();
        assert_eq!(wire, serde_json::json!({}));
    }

    #[test]
    fn cosmetics_match_the_api_shape() {
        let columns = CosmeticColumns {
            avatar_decoration_id: Some(1_472_426_752_046_002_208),
            display_name_effect: Some(3),
            display_name_color_1: Some(0xff00ff),
            ..CosmeticColumns::default()
        };
        let wire = serde_json::to_value(columns.to_wire()).unwrap();
        assert_eq!(
            wire,
            serde_json::json!({
                "avatar_decoration_id": "1472426752046002208",
                "display_name_styles": {"font_id": 0, "effect_id": 3, "colors": [0xff00ff]},
            })
        );
    }
}
