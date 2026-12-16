//! Offline English grammar and spelling check with Harper (Apache-2.0, runs locally).

use harper_core::linting::{LintGroup, Linter, Suggestion};
use harper_core::spell::FstDictionary;
use harper_core::{Dialect, Document};
use serde::Serialize;
use std::sync::{Mutex, OnceLock};

#[derive(Serialize, Debug, PartialEq)]
pub struct Issue {
    /// UTF-16 offsets into the text, as JavaScript counts them.
    pub start: usize,
    pub end: usize,
    pub kind: String,
    pub message: String,
    pub suggestions: Vec<String>,
}

fn dialect(code: &str) -> Dialect {
    match code {
        "uk" | "gb" => Dialect::British,
        "au" => Dialect::Australian,
        "ca" => Dialect::Canadian,
        "in" => Dialect::Indian,
        _ => Dialect::American,
    }
}

static LINTERS: OnceLock<Mutex<Vec<(String, LintGroup)>>> = OnceLock::new();

pub fn check(text: &str, dialect_code: &str) -> Vec<Issue> {
    let cache = LINTERS.get_or_init(|| Mutex::new(Vec::new()));
    let mut cache = cache.lock().unwrap_or_else(|e| e.into_inner());
    if !cache.iter().any(|(d, _)| d == dialect_code) {
        cache.push((dialect_code.to_string(), LintGroup::new_curated(FstDictionary::curated(), dialect(dialect_code))));
    }
    let linter = &mut cache.iter_mut().find(|(d, _)| d == dialect_code).expect("just added").1;
    let doc = Document::new_plain_english_curated(text);
    let chars: Vec<char> = text.chars().collect();
    // char index → UTF-16 index
    let mut u16_at = Vec::with_capacity(chars.len() + 1);
    let mut n = 0;
    for c in &chars {
        u16_at.push(n);
        n += c.len_utf16();
    }
    u16_at.push(n);
    let mut lints = linter.lint(&doc);
    lints.sort_by_key(|l| l.span.start);
    lints
        .into_iter()
        .filter(|l| l.span.end <= chars.len() && l.span.start < l.span.end)
        .map(|l| {
            let original: String = chars[l.span.start..l.span.end].iter().collect();
            let suggestions = l
                .suggestions
                .iter()
                .take(4)
                .map(|s| match s {
                    Suggestion::ReplaceWith(cs) => cs.iter().collect(),
                    Suggestion::InsertAfter(cs) => format!("{original}{}", cs.iter().collect::<String>()),
                    Suggestion::Remove => String::new(),
                })
                .collect();
            Issue { start: u16_at[l.span.start], end: u16_at[l.span.end], kind: l.lint_kind.to_string(), message: l.message, suggestions }
        })
        .collect()
}

#[tauri::command]
pub async fn grammar_check(text: String, dialect: Option<String>) -> Result<Vec<Issue>, String> {
    if text.len() > 100_000 {
        return Err("text too long".into());
    }
    tauri::async_runtime::spawn_blocking(move || check(&text, dialect.as_deref().unwrap_or("us"))).await.map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn finds_spelling_and_grammar_with_js_offsets() {
        let issues = check("I has a apple. 日本 Thsi is fine.", "us");
        assert!(issues.iter().any(|i| i.suggestions.iter().any(|s| s == "an")), "{issues:?}");
        let typo = issues.iter().find(|i| i.suggestions.iter().any(|s| s == "This")).expect("spelling");
        // "日本" is two UTF-16 units, so offsets match JavaScript's
        assert_eq!((typo.start, typo.end), (18, 22));
        assert!(check("This is a good sentence.", "us").is_empty());
    }
}
