#!/usr/bin/env python3
"""Cross-platform, read-only, secret-safe inventory for AI agent setups."""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from pathlib import Path
from typing import Any

try:
    import tomllib  # Python 3.11+
except ImportError:  # pragma: no cover
    tomllib = None  # type: ignore[assignment]

SKIP_DIRS = {
    ".git",
    "node_modules",
    ".venv",
    "venv",
    "dist",
    "build",
    "target",
    "__pycache__",
    ".next",
    ".nuxt",
    ".cache",
    "vendor",
    ".tox",
    ".idea",
    ".vscode",
}

RULE_FILENAMES = {
    "AGENTS.md",
    "AGENTS.override.md",
    "CLAUDE.md",
    "CLAUDE.local.md",
    "GEMINI.md",
    ".cursorrules",
}

PROJECT_SKILL_ROOTS = [
    "skills",
    ".agents/skills",
    ".claude/skills",
    ".dsh/skills",
    ".cursor/skills",
    ".gemini/skills",
    ".codex/skills",
]

GLOBAL_SKILL_ROOTS = [
    ".agents/skills",
    ".claude/skills",
    ".dsh/skills",
    ".cursor/skills",
    ".gemini/skills",
    ".config/opencode/skills",
    ".copilot/skills",
    ".codex/skills",
]

PROJECT_SETTINGS_FILES = [
    ".claude/settings.json",
    ".claude/settings.local.json",
    ".mcp.json",
    ".codex/config.toml",
    ".cursor/mcp.json",
    ".gemini/settings.json",
    "opencode.json",
]

GLOBAL_SETTINGS_FILES = [
    ".claude/settings.json",
    ".codex/config.toml",
    ".cursor/mcp.json",
    ".gemini/settings.json",
    ".config/opencode/opencode.json",
    ".pi/agent/settings.json",
]

TOP_DOC_GLOBS = [
    "README*.md",
    "CONTRIBUTING.md",
    "ARCHITECTURE.md",
    "GLOSSARY.md",
]

VERIFIER_CONFIG_FILES = [
    ".pre-commit-config.yaml",
    ".eslintrc",
    ".eslintrc.json",
    ".eslintrc.js",
    ".eslintrc.cjs",
    "eslint.config.js",
    "eslint.config.mjs",
    "eslint.config.ts",
    "biome.json",
    "ruff.toml",
    ".ruff.toml",
    "tsconfig.json",
]

MODEL_CONFIG_KEYS = {
    "model",
    "default_model",
    "reasoning",
    "reasoning_effort",
    "model_reasoning_effort",
    "effort",
    "mode",
    "tier",
    "service_tier",
    "approval_policy",
    "sandbox_mode",
}

LINK_RE = re.compile(r"(?<!!)\[([^\]]+)\]\(([^)\s]+(?:\s+\"[^\"]*\")?)\)")
FENCE_RE = re.compile(r"^\s*(`{3,}|~{3,})")


def read_text_safe(path: Path) -> str:
    return path.read_text(encoding="utf-8", errors="replace")


def rel_posix(path: Path, root: Path) -> str:
    try:
        return path.resolve().relative_to(root.resolve()).as_posix()
    except ValueError:
        return path.as_posix()


def parse_frontmatter(text: str) -> tuple[dict[str, str], str, int, int]:
    """Parse simple YAML frontmatter without external dependencies.

    Returns (fields, body, fm_bytes, body_bytes).
    """
    lines = text.splitlines(keepends=True)
    if not lines or lines[0].strip() != "---":
        return {}, text, 0, len(text.encode("utf-8"))

    end_idx = None
    for idx in range(1, len(lines)):
        if lines[idx].strip() == "---":
            end_idx = idx
            break
    if end_idx is None:
        return {}, text, 0, len(text.encode("utf-8"))

    fm_lines = lines[1:end_idx]
    fm_text = "".join(lines[: end_idx + 1])
    body = "".join(lines[end_idx + 1 :])

    fields: dict[str, str] = {}
    i = 0
    while i < len(fm_lines):
        raw = fm_lines[i].rstrip("\r\n")
        stripped = raw.strip()
        if not stripped or stripped.startswith("#"):
            i += 1
            continue
        match = re.match(r"^([A-Za-z0-9_-]+)\s*:\s*(.*)$", raw)
        if not match:
            i += 1
            continue
        key, val = match.group(1), match.group(2).strip()
        if val in ("|", "|-", ">", ">-"):
            block_parts: list[str] = []
            i += 1
            while i < len(fm_lines):
                nxt = fm_lines[i].rstrip("\r\n")
                if nxt.startswith((" ", "\t")) or nxt.strip() == "":
                    block_parts.append(nxt.strip())
                    i += 1
                else:
                    break
            fields[key] = " ".join(p for p in block_parts if p).strip()
            continue
        if (val.startswith('"') and val.endswith('"')) or (
            val.startswith("'") and val.endswith("'")
        ):
            val = val[1:-1]
        elif val == "" and i + 1 < len(fm_lines) and fm_lines[i + 1].startswith((" ", "\t")):
            cont: list[str] = []
            i += 1
            while i < len(fm_lines):
                nxt = fm_lines[i].rstrip("\r\n")
                if nxt.startswith((" ", "\t")):
                    cont.append(nxt.strip())
                    i += 1
                else:
                    break
            val = " ".join(cont).strip()
            fields[key] = val
            continue
        fields[key] = val
        i += 1

    return fields, body, len(fm_text.encode("utf-8")), len(body.encode("utf-8"))


def is_thin_pointer(text: str, target_name: str = "AGENTS.md") -> bool:
    non_empty = [ln.strip() for ln in text.splitlines() if ln.strip()]
    if len(non_empty) > 30 or len(text.encode("utf-8")) > 1536:
        return False
    lowered = text.lower()
    return f"@{target_name.lower()}" in lowered or target_name.lower() in lowered


def walk_project_rules(root: Path, max_depth: int) -> list[Path]:
    found: list[Path] = []
    root_resolved = root.resolve()

    for dirpath, dirnames, filenames in os.walk(root_resolved):
        cur = Path(dirpath)
        depth = len(cur.relative_to(root_resolved).parts)
        dirnames[:] = sorted(d for d in dirnames if d not in SKIP_DIRS)
        if depth >= max_depth:
            dirnames[:] = []

        for fname in sorted(filenames):
            if fname in RULE_FILENAMES:
                found.append(cur / fname)

    special_globs = [
        ".github/copilot-instructions.md",
    ]
    for rel in special_globs:
        candidate = root_resolved / rel
        if candidate.is_file():
            found.append(candidate)

    for pattern in (
        ".claude/rules/*.md",
        ".cursor/rules/*.md",
        ".cursor/rules/*.mdc",
        ".github/instructions/*.instructions.md",
    ):
        for candidate in sorted(root_resolved.glob(pattern)):
            if candidate.is_file():
                found.append(candidate)

    deduped: list[Path] = []
    seen: set[Path] = set()
    for p in found:
        rp = p.resolve()
        if rp not in seen:
            seen.add(rp)
            deduped.append(p)
    return deduped


def classify_rule(path: Path, root: Path, text: str) -> str:
    rel = rel_posix(path, root)
    if (
        rel.startswith(".claude/rules/")
        or rel.startswith(".cursor/rules/")
        or rel.startswith(".github/instructions/")
    ):
        fm, _, _, _ = parse_frontmatter(text)
        if any(k in fm for k in ("paths", "globs", "applyTo")):
            return "path-scoped"
        return "always"
    if path.parent.resolve() == root.resolve() or rel == ".github/copilot-instructions.md":
        return "always"
    return "nested"


def inspect_rules(root: Path, include_global: bool, max_depth: int) -> dict[str, Any]:
    project_entries: list[dict[str, Any]] = []
    by_dir: dict[str, list[dict[str, Any]]] = {}

    for path in walk_project_rules(root, max_depth):
        text = read_text_safe(path)
        size = len(text.encode("utf-8"))
        lines = len(text.splitlines())
        scope = classify_rule(path, root, text)
        rel = rel_posix(path, root)
        thin = path.name != "AGENTS.md" and is_thin_pointer(text, "AGENTS.md")
        entry = {
            "path": rel,
            "scope": scope,
            "bytes": size,
            "lines": lines,
            "empty": size == 0,
            "thin_pointer": thin,
        }
        project_entries.append(entry)
        if scope in ("always", "nested") and path.name in RULE_FILENAMES:
            parent_rel = rel_posix(path.parent, root) if path.parent.resolve() != root.resolve() else "."
            by_dir.setdefault(parent_rel, []).append(entry)

    parallel_guides: list[dict[str, Any]] = []
    for parent_rel, items in sorted(by_dir.items()):
        if len(items) > 1:
            non_thin = [it for it in items if not it["thin_pointer"]]
            if len(non_thin) > 1:
                parallel_guides.append(
                    {"directory": parent_rel, "files": [it["path"] for it in non_thin]}
                )

    global_entries: list[dict[str, Any]] = []
    if include_global:
        home = Path.home()
        candidates = [
            home / ".claude/CLAUDE.md",
            home / ".codex/AGENTS.md",
            home / ".codex/AGENTS.override.md",
            home / ".gemini/GEMINI.md",
            home / ".config/opencode/AGENTS.md",
            home / ".pi/agent/AGENTS.md",
        ]
        candidates.extend(sorted((home / ".claude/rules").glob("*.md")) if (home / ".claude/rules").is_dir() else [])
        seen_global: set[Path] = set()
        for path in candidates:
            if not path.is_file():
                continue
            rp = path.resolve()
            if rp in seen_global:
                continue
            seen_global.add(rp)
            text = read_text_safe(path)
            size = len(text.encode("utf-8"))
            global_entries.append(
                {
                    "path": path.as_posix(),
                    "bytes": size,
                    "lines": len(text.splitlines()),
                    "empty": size == 0,
                }
            )

    return {
        "project": project_entries,
        "parallel_guides": parallel_guides,
        "global": global_entries,
    }


def scan_skill_roots(roots: list[Path], base_for_rel: Path | None) -> tuple[list[dict[str, Any]], list[str]]:
    skills: list[dict[str, Any]] = []
    broken_symlinks: list[str] = []
    by_resolved: dict[Path, dict[str, Any]] = {}

    for skill_root in roots:
        if not skill_root.exists() or not skill_root.is_dir():
            continue
        for child in sorted(skill_root.iterdir()):
            if child.is_symlink() and not child.exists():
                label = rel_posix(child, base_for_rel) if base_for_rel else child.as_posix()
                broken_symlinks.append(label)
                continue
            if not child.is_dir():
                continue
            skill_md = child / "SKILL.md"
            if skill_md.is_symlink() and not skill_md.exists():
                label = rel_posix(skill_md, base_for_rel) if base_for_rel else skill_md.as_posix()
                broken_symlinks.append(label)
                continue
            if not skill_md.is_file():
                continue

            resolved = skill_md.resolve()
            display_path = rel_posix(skill_md, base_for_rel) if base_for_rel else skill_md.as_posix()
            if resolved in by_resolved:
                by_resolved[resolved]["aliases"].append(display_path)
                continue

            text = read_text_safe(skill_md)
            fm, body, fm_bytes, body_bytes = parse_frontmatter(text)
            refs_count = sum(1 for p in (child / "references").rglob("*") if p.is_file()) if (child / "references").is_dir() else 0
            scripts_count = sum(1 for p in (child / "scripts").rglob("*") if p.is_file()) if (child / "scripts").is_dir() else 0
            assets_count = sum(1 for p in (child / "assets").rglob("*") if p.is_file()) if (child / "assets").is_dir() else 0

            issues: list[str] = []
            name = fm.get("name", "")
            desc = fm.get("description", "")
            if fm_bytes == 0:
                issues.append("missing_frontmatter")
            if not name:
                issues.append("missing_name")
            elif name != child.name:
                issues.append(f"name_mismatch:{name}!={child.name}")
            if not desc:
                issues.append("missing_description")
            elif len(desc.encode("utf-8")) > 350:
                issues.append("oversized_description")
            if body_bytes > 8192 and refs_count == 0:
                issues.append("large_body_without_references")

            record = {
                "name": name or child.name,
                "dir_name": child.name,
                "path": display_path,
                "aliases": [],
                "frontmatter_bytes": fm_bytes,
                "description_bytes": len(desc.encode("utf-8")),
                "body_bytes": body_bytes,
                "body_lines": len(body.splitlines()),
                "references_count": refs_count,
                "scripts_count": scripts_count,
                "assets_count": assets_count,
                "issues": issues,
            }
            by_resolved[resolved] = record
            skills.append(record)

    return skills, broken_symlinks


def inspect_skills(root: Path, include_global: bool) -> dict[str, Any]:
    proj_roots = [root / rel for rel in PROJECT_SKILL_ROOTS]
    proj_skills, proj_broken = scan_skill_roots(proj_roots, root)

    global_skills: list[dict[str, Any]] = []
    global_broken: list[str] = []
    if include_global:
        home = Path.home()
        g_roots = [home / rel for rel in GLOBAL_SKILL_ROOTS]
        global_skills, global_broken = scan_skill_roots(g_roots, None)

    def find_duplicates(items: list[dict[str, Any]]) -> list[str]:
        counts: dict[str, int] = {}
        for it in items:
            counts[it["name"]] = counts.get(it["name"], 0) + 1
        return sorted(name for name, c in counts.items() if c > 1)

    return {
        "project": proj_skills,
        "global": global_skills,
        "broken_symlinks": proj_broken + global_broken,
        "duplicate_names": {
            "project": find_duplicates(proj_skills),
            "global": find_duplicates(global_skills),
        },
    }


def extract_model_keys(obj: Any, found: dict[str, Any]) -> None:
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in MODEL_CONFIG_KEYS and isinstance(v, (str, int, float, bool)):
                found[k] = v
            elif isinstance(v, (dict, list)):
                extract_model_keys(v, found)
    elif isinstance(obj, list):
        for item in obj:
            extract_model_keys(item, found)


def parse_toml_safe(text: str) -> dict[str, Any] | None:
    if tomllib is not None:
        try:
            return tomllib.loads(text)
        except Exception:
            return None
    data: dict[str, Any] = {}
    section = ""
    for raw in text.splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        sec_m = re.match(r"^\[([^\]]+)\]$", line)
        if sec_m:
            section = sec_m.group(1).strip()
            continue
        kv_m = re.match(r'^([A-Za-z0-9_.-]+)\s*=\s*"([^"]*)"', line)
        if kv_m:
            key, val = kv_m.group(1), kv_m.group(2)
            target = data
            if section:
                for part in section.split("."):
                    target = target.setdefault(part, {})
            target[key] = val
    return data


def summarize_settings_file(path: Path, display: str, base_root: Path | None) -> tuple[dict[str, Any] | None, str | None]:
    if not path.is_file():
        return None, None
    text = read_text_safe(path)
    if path.suffix == ".toml":
        parsed = parse_toml_safe(text)
    else:
        try:
            parsed = json.loads(text)
        except Exception:
            return None, f"unparseable_config:{display}"

    if not isinstance(parsed, dict):
        return None, f"unparseable_config:{display}"

    model_params: dict[str, Any] = {}
    extract_model_keys(parsed, model_params)

    perms = parsed.get("permissions", {})
    allow_list = perms.get("allow", []) if isinstance(perms, dict) else []
    ask_list = perms.get("ask", []) if isinstance(perms, dict) else []
    deny_list = perms.get("deny", []) if isinstance(perms, dict) else []

    allowed_tools = parsed.get("allowedTools", [])
    wildcard_allow = (isinstance(allow_list, list) and "*" in allow_list) or (
        isinstance(allowed_tools, list) and "*" in allowed_tools
    )
    permission_skip = bool(
        parsed.get("dangerouslySkipPermissions")
        or parsed.get("skipPermissions")
        or parsed.get("permissionMode") == "bypassPermissions"
    )
    env_block = parsed.get("env", {})
    api_base_override = isinstance(env_block, dict) and any(
        k in env_block for k in ("ANTHROPIC_BASE_URL", "OPENAI_BASE_URL", "OPENAI_API_BASE")
    )
    auto_trust_mcp = bool(parsed.get("enableAllProjectMcpServers"))

    hooks_raw = parsed.get("hooks", {})
    hook_events: list[str] = []
    missing_hook_scripts: list[str] = []
    if isinstance(hooks_raw, dict):
        hook_events = sorted(hooks_raw.keys())
        for entries in hooks_raw.values():
            if not isinstance(entries, list):
                continue
            for entry in entries:
                hook_list = entry.get("hooks", []) if isinstance(entry, dict) else []
                for hook in hook_list:
                    if not isinstance(hook, dict):
                        continue
                    cmd = hook.get("command", "")
                    if isinstance(cmd, str) and base_root is not None:
                        for token in cmd.split():
                            cleaned = token.strip("\"'")
                            if cleaned.endswith((".sh", ".py", ".js", ".ts")) and not cleaned.startswith(("http://", "https://")):
                                cand = Path(cleaned) if os.path.isabs(cleaned) else (base_root / cleaned)
                                if not cand.exists():
                                    missing_hook_scripts.append(cleaned)

    mcp_servers: list[str] = []
    mcp_obj = parsed.get("mcpServers") or parsed.get("mcp") or {}
    if isinstance(mcp_obj, dict):
        mcp_servers = sorted(str(k) for k in mcp_obj.keys())

    return {
        "path": display,
        "model_params": model_params,
        "permissions_counts": {
            "allow": len(allow_list) if isinstance(allow_list, list) else 0,
            "ask": len(ask_list) if isinstance(ask_list, list) else 0,
            "deny": len(deny_list) if isinstance(deny_list, list) else 0,
        },
        "risk_flags": {
            "wildcard_allow": wildcard_allow,
            "permission_skip": permission_skip,
            "api_base_url_override": api_base_override,
            "auto_trust_mcp": auto_trust_mcp,
        },
        "hook_events": hook_events,
        "missing_hook_scripts": sorted(set(missing_hook_scripts)),
        "mcp_servers": mcp_servers,
    }, None


def inspect_configs(root: Path, include_global: bool) -> tuple[dict[str, Any], list[str]]:
    project_configs: list[dict[str, Any]] = []
    global_configs: list[dict[str, Any]] = []
    gaps: list[str] = []

    for rel in PROJECT_SETTINGS_FILES:
        summary, err = summarize_settings_file(root / rel, rel, root)
        if summary:
            project_configs.append(summary)
        if err:
            gaps.append(err)

    if include_global:
        home = Path.home()
        for rel in GLOBAL_SETTINGS_FILES:
            p = home / rel
            summary, err = summarize_settings_file(p, p.as_posix(), None)
            if summary:
                global_configs.append(summary)
            if err:
                gaps.append(err)

    env_files_present = [
        name for name in (".env", ".env.local", ".env.production") if (root / name).exists()
    ]

    return {
        "project": project_configs,
        "global": global_configs,
        "env_files_present": env_files_present,
    }, gaps


def inspect_memory(include_global: bool) -> list[dict[str, Any]]:
    if not include_global:
        return []
    mem_root = Path.home() / ".claude/projects"
    if not mem_root.is_dir():
        return []
    results: list[dict[str, Any]] = []
    for mem_file in sorted(mem_root.glob("*/memory/MEMORY.md")):
        if mem_file.is_file():
            text = read_text_safe(mem_file)
            results.append(
                {
                    "path": mem_file.as_posix(),
                    "bytes": len(text.encode("utf-8")),
                    "lines": len(text.splitlines()),
                }
            )
    return results


def inspect_docs_and_verifiers(root: Path) -> dict[str, Any]:
    docs: list[dict[str, Any]] = []
    seen: set[Path] = set()
    for pat in TOP_DOC_GLOBS:
        for p in sorted(root.glob(pat)):
            if p.is_file() and p.resolve() not in seen:
                seen.add(p.resolve())
                text = read_text_safe(p)
                docs.append(
                    {
                        "path": rel_posix(p, root),
                        "bytes": len(text.encode("utf-8")),
                        "lines": len(text.splitlines()),
                    }
                )

    docs_dir = root / "docs"
    if docs_dir.is_dir():
        count = 0
        for p in sorted(docs_dir.rglob("*.md")):
            if count >= 50:
                break
            if p.is_file() and p.resolve() not in seen:
                seen.add(p.resolve())
                text = read_text_safe(p)
                docs.append(
                    {
                        "path": rel_posix(p, root),
                        "bytes": len(text.encode("utf-8")),
                        "lines": len(text.splitlines()),
                    }
                )
                count += 1

    pkg_scripts: list[str] = []
    pkg_file = root / "package.json"
    if pkg_file.is_file():
        try:
            pkg = json.loads(read_text_safe(pkg_file))
            if isinstance(pkg, dict) and isinstance(pkg.get("scripts"), dict):
                pkg_scripts = sorted(str(k) for k in pkg["scripts"].keys())
        except Exception:
            pass

    pyproject_tools: list[str] = []
    pyproject_file = root / "pyproject.toml"
    if pyproject_file.is_file():
        parsed = parse_toml_safe(read_text_safe(pyproject_file))
        if isinstance(parsed, dict) and isinstance(parsed.get("tool"), dict):
            for tool_name in ("pytest", "ruff", "mypy", "pyright", "flake8", "black"):
                if tool_name in parsed["tool"]:
                    pyproject_tools.append(tool_name)

    make_targets: list[str] = []
    for mk_name in ("Makefile", "justfile"):
        mk_path = root / mk_name
        if mk_path.is_file():
            for line in read_text_safe(mk_path).splitlines():
                m = re.match(r"^([A-Za-z0-9_.-]+)\s*:", line)
                if m and not m.group(1).startswith("."):
                    make_targets.append(f"{mk_name}:{m.group(1)}")

    manifests = [name for name in ("Cargo.toml", "go.mod") if (root / name).is_file()]
    linter_configs = [name for name in VERIFIER_CONFIG_FILES if (root / name).is_file()]

    workflows: list[dict[str, Any]] = []
    wf_dir = root / ".github/workflows"
    if wf_dir.is_dir():
        for wf in sorted(list(wf_dir.glob("*.yml")) + list(wf_dir.glob("*.yaml"))):
            if not wf.is_file():
                continue
            wf_text = read_text_safe(wf)
            ignores_docs = bool(
                re.search(r"paths-ignore\s*:[\s\S]{0,200}(?:\*\.md|AGENTS\.md|\.claude)", wf_text)
            )
            workflows.append(
                {
                    "path": rel_posix(wf, root),
                    "ignores_docs_or_guidance": ignores_docs,
                }
            )

    return {
        "docs": docs,
        "verifiers": {
            "package_scripts": pkg_scripts,
            "pyproject_tools": pyproject_tools,
            "make_targets": make_targets[:30],
            "manifests": manifests,
            "linter_configs": linter_configs,
            "workflows": workflows,
        },
    }


def strip_inline_code(line: str) -> str:
    return re.sub(r"`[^`]*`", "", line)


def is_ignored_link(target: str) -> bool:
    if not target or target.startswith("#"):
        return True
    lower = target.lower()
    if lower.startswith(("http://", "https://", "mailto:", "file:", "tel:", "data:")):
        return True
    if any(ch in target for ch in ("<", ">", "{", "}", "*", "$")):
        return True
    return False


def check_dead_links(root: Path, files: list[Path]) -> list[dict[str, Any]]:
    dead: list[dict[str, Any]] = []
    seen_files: set[Path] = set()
    root_resolved = root.resolve()

    for path in files:
        if not path.is_file():
            continue
        rp = path.resolve()
        if rp in seen_files:
            continue
        seen_files.add(rp)

        text = read_text_safe(path)
        in_fence = False
        fence_char = ""
        fence_len = 0

        for line_no, raw_line in enumerate(text.splitlines(), start=1):
            m_fence = FENCE_RE.match(raw_line)
            if m_fence:
                marker = m_fence.group(1)
                if not in_fence:
                    in_fence = True
                    fence_char = marker[0]
                    fence_len = len(marker)
                elif marker[0] == fence_char and len(marker) >= fence_len:
                    in_fence = False
                continue
            if in_fence:
                continue

            cleaned = strip_inline_code(raw_line)
            for m in LINK_RE.finditer(cleaned):
                raw_target = m.group(2).strip()
                target = raw_target.split()[0].strip("<>")
                if is_ignored_link(target):
                    continue
                target_path = target.split("#", 1)[0].split("?", 1)[0]
                if not target_path:
                    continue

                cand = (path.parent / target_path).resolve()
                cand_root = (root_resolved / target_path.lstrip("/")).resolve()
                if not cand.exists() and not cand_root.exists():
                    dead.append(
                        {
                            "file": rel_posix(path, root),
                            "line": line_no,
                            "target": target,
                        }
                    )
    return dead


def compute_budget(
    rules: dict[str, Any], skills: dict[str, Any], memory: list[dict[str, Any]]
) -> dict[str, Any]:
    def sum_bytes_lines(items: list[dict[str, Any]], b_key: str, l_key: str | None) -> tuple[int, int]:
        total_b = sum(int(it.get(b_key, 0)) for it in items)
        total_l = sum(int(it.get(l_key, 0)) for it in items) if l_key else 0
        return total_b, total_l

    proj_always = [r for r in rules["project"] if r["scope"] == "always"]
    proj_scoped = [r for r in rules["project"] if r["scope"] == "path-scoped"]
    pa_b, pa_l = sum_bytes_lines(proj_always, "bytes", "lines")
    ps_b, ps_l = sum_bytes_lines(proj_scoped, "bytes", "lines")
    pskill_b, _ = sum_bytes_lines(skills["project"], "frontmatter_bytes", None)
    pskill_body_b, _ = sum_bytes_lines(skills["project"], "body_bytes", None)

    gr_b, gr_l = sum_bytes_lines(rules["global"], "bytes", "lines")
    gskill_b, _ = sum_bytes_lines(skills["global"], "frontmatter_bytes", None)
    mem_b, mem_l = sum_bytes_lines(memory, "bytes", "lines")

    always_project_b = pa_b + pskill_b
    always_global_b = gr_b + gskill_b + mem_b

    return {
        "project_always_rules": {"bytes": pa_b, "lines": pa_l},
        "project_path_scoped_rules": {"bytes": ps_b, "lines": ps_l},
        "project_skill_frontmatter": {"bytes": pskill_b, "count": len(skills["project"])},
        "project_skill_bodies_on_demand": {"bytes": pskill_body_b},
        "project_always_total": {"bytes": always_project_b, "est_tokens": always_project_b // 4},
        "global_rules": {"bytes": gr_b, "lines": gr_l},
        "global_skill_frontmatter": {"bytes": gskill_b, "count": len(skills["global"])},
        "global_memory_index": {"bytes": mem_b, "lines": mem_l},
        "global_always_total": {"bytes": always_global_b, "est_tokens": always_global_b // 4},
    }


def format_text(report: dict[str, Any]) -> str:
    lines: list[str] = []
    b = report["budget"]
    lines.append(f"=== CHECKUP INVENTORY: {report['project_root']} ===")
    lines.append("")
    lines.append("[ALWAYS-LOADED BUDGET]")
    lines.append(
        f"  Project always rules : {b['project_always_rules']['bytes']} B ({b['project_always_rules']['lines']} lines)"
    )
    lines.append(
        f"  Project scoped rules : {b['project_path_scoped_rules']['bytes']} B ({b['project_path_scoped_rules']['lines']} lines)"
    )
    lines.append(
        f"  Project skills (fm)  : {b['project_skill_frontmatter']['bytes']} B ({b['project_skill_frontmatter']['count']} skills)"
    )
    lines.append(
        f"  Project always total : {b['project_always_total']['bytes']} B (~{b['project_always_total']['est_tokens']} tokens)"
    )
    if report["include_global"]:
        lines.append(
            f"  Global rules         : {b['global_rules']['bytes']} B ({b['global_rules']['lines']} lines)"
        )
        lines.append(
            f"  Global skills (fm)   : {b['global_skill_frontmatter']['bytes']} B ({b['global_skill_frontmatter']['count']} skills)"
        )
        lines.append(
            f"  Global memory index  : {b['global_memory_index']['bytes']} B ({b['global_memory_index']['lines']} lines)"
        )
        lines.append(
            f"  Global always total  : {b['global_always_total']['bytes']} B (~{b['global_always_total']['est_tokens']} tokens)"
        )

    lines.append("")
    lines.append("[RULES]")
    for r in report["rules"]["project"]:
        flags = []
        if r["thin_pointer"]:
            flags.append("thin-pointer")
        if r["empty"]:
            flags.append("EMPTY")
        suffix = f" [{' '.join(flags)}]" if flags else ""
        lines.append(f"  - {r['path']} ({r['scope']}, {r['bytes']} B, {r['lines']} L){suffix}")
    if not report["rules"]["project"]:
        lines.append("  (none)")
    for pg in report["rules"]["parallel_guides"]:
        lines.append(f"  ! Parallel unlinked guides in {pg['directory']}: {', '.join(pg['files'])}")

    lines.append("")
    lines.append("[SKILLS]")
    for s in report["skills"]["project"]:
        issue_str = f" | issues: {', '.join(s['issues'])}" if s["issues"] else ""
        lines.append(
            f"  - {s['name']} ({s['path']}): fm={s['frontmatter_bytes']} B, body={s['body_bytes']} B ({s['body_lines']} L), refs={s['references_count']}, scripts={s['scripts_count']}{issue_str}"
        )
    if not report["skills"]["project"]:
        lines.append("  (none)")
    for broken in report["skills"]["broken_symlinks"]:
        lines.append(f"  ! Broken symlink: {broken}")
    if report["skills"]["duplicate_names"]["project"]:
        lines.append(f"  ! Duplicate project skill names: {', '.join(report['skills']['duplicate_names']['project'])}")

    if report["include_global"]:
        lines.append("")
        lines.append(f"[GLOBAL SURFACES] ({len(report['rules']['global'])} rule files, {len(report['skills']['global'])} skills, {len(report['memory'])} memory indexes)")
        for r in report["rules"]["global"]:
            lines.append(f"  - rule: {r['path']} ({r['bytes']} B, {r['lines']} L)")
        for s in report["skills"]["global"]:
            issue_str = f" | issues: {', '.join(s['issues'])}" if s["issues"] else ""
            lines.append(f"  - skill: {s['name']} ({s['path']}) fm={s['frontmatter_bytes']} B{issue_str}")
        for m in report["memory"]:
            lines.append(f"  - memory: {m['path']} ({m['bytes']} B, {m['lines']} L)")

    lines.append("")
    lines.append("[CONFIGS / HOOKS / MCP]")
    for c in report["configs"]["project"] + report["configs"]["global"]:
        risks = [k for k, v in c["risk_flags"].items() if v]
        lines.append(
            f"  - {c['path']} | perms(a/q/d)={c['permissions_counts']['allow']}/{c['permissions_counts']['ask']}/{c['permissions_counts']['deny']} | hooks={c['hook_events'] or 'none'} | mcp={c['mcp_servers'] or 'none'}"
        )
        if c["model_params"]:
            lines.append(f"    model_params={c['model_params']}")
        if risks:
            lines.append(f"    ! risks={', '.join(risks)}")
        if c["missing_hook_scripts"]:
            lines.append(f"    ! missing_hook_scripts={', '.join(c['missing_hook_scripts'])}")
    if not (report["configs"]["project"] or report["configs"]["global"]):
        lines.append("  (none)")
    if report["configs"]["env_files_present"]:
        lines.append(f"  - env files present (not read): {', '.join(report['configs']['env_files_present'])}")

    lines.append("")
    lines.append("[DOCS & VERIFIERS]")
    v = report["docs_and_verifiers"]["verifiers"]
    lines.append(f"  Docs ({len(report['docs_and_verifiers']['docs'])}): {', '.join(d['path'] for d in report['docs_and_verifiers']['docs'][:15])}")
    if v["package_scripts"]:
        lines.append(f"  package.json scripts: {', '.join(v['package_scripts'])}")
    if v["pyproject_tools"]:
        lines.append(f"  pyproject tools: {', '.join(v['pyproject_tools'])}")
    if v["make_targets"]:
        lines.append(f"  Make/Just targets: {', '.join(v['make_targets'])}")
    if v["manifests"]:
        lines.append(f"  Manifests: {', '.join(v['manifests'])}")
    if v["linter_configs"]:
        lines.append(f"  Linter/type configs: {', '.join(v['linter_configs'])}")
    for wf in v["workflows"]:
        flag = " [ignores-docs/guidance]" if wf["ignores_docs_or_guidance"] else ""
        lines.append(f"  Workflow: {wf['path']}{flag}")

    lines.append("")
    lines.append("[DEAD LOCAL LINKS]")
    if report["dead_links"]:
        for dl in report["dead_links"]:
            lines.append(f"  ! {dl['file']}:{dl['line']} -> {dl['target']}")
    else:
        lines.append("  (none)")

    lines.append("")
    lines.append("[COVERAGE GAPS]")
    for gap in report["coverage_gaps"]:
        lines.append(f"  - {gap}")

    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description="Read-only, secret-safe AI agent setup inventory.")
    parser.add_argument("project_root", nargs="?", default=".", help="Repository root (default: .)")
    parser.add_argument("--global", dest="include_global", action="store_true", help="Include user-level rules, skills, configs, and memory indexes")
    parser.add_argument("--json", dest="as_json", action="store_true", help="Emit JSON output")
    parser.add_argument("--max-depth", type=int, default=4, help="Max directory depth for nested rule files (default: 4)")
    args = parser.parse_args()

    root = Path(args.project_root).resolve()
    if not root.is_dir():
        print(f"Error: project root not found: {root}", file=sys.stderr)
        return 1

    rules = inspect_rules(root, args.include_global, args.max_depth)
    skills = inspect_skills(root, args.include_global)
    configs, config_gaps = inspect_configs(root, args.include_global)
    memory = inspect_memory(args.include_global)
    docs_verifiers = inspect_docs_and_verifiers(root)

    link_scan_files: list[Path] = [root / r["path"] for r in rules["project"]]
    link_scan_files.extend(root / s["path"] for s in skills["project"])
    link_scan_files.extend(sorted(root.glob("README*.md")))
    dead_links = check_dead_links(root, link_scan_files)

    budget = compute_budget(rules, skills, memory)
    coverage_gaps = list(config_gaps)
    if not args.include_global:
        coverage_gaps.append("global_surfaces_skipped (pass --global to inspect user-level rules, skills, configs, and memory)")
    coverage_gaps.append("non_editable_ui_surfaces (host UI custom instructions and platform memory require manual review)")
    coverage_gaps.append("live_mcp_probes_not_run (static config presence only)")

    report = {
        "project_root": root.as_posix(),
        "include_global": args.include_global,
        "budget": budget,
        "rules": rules,
        "skills": skills,
        "configs": configs,
        "memory": memory,
        "docs_and_verifiers": docs_verifiers,
        "dead_links": dead_links,
        "coverage_gaps": coverage_gaps,
    }

    if args.as_json:
        print(json.dumps(report, indent=2, ensure_ascii=False))
    else:
        print(format_text(report))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
