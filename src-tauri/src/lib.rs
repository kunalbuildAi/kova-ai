use std::collections::HashMap;
use std::fs;
use std::net::TcpListener;
use std::process::Child;
use std::sync::Mutex;
use std::io::{Read, Write};
use std::net::{SocketAddr, TcpStream};
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::Duration;
use tauri::Manager;

/// Finds the folder that holds `frontend/` and `kova-desktop/`, so no user path is hardcoded.
/// Searches up from the current folder, then up from the app's own exe folder.
fn find_project_root() -> Result<PathBuf, String> {
    let mut starts: Vec<PathBuf> = Vec::new();
    if let Ok(cwd) = std::env::current_dir() {
        starts.push(cwd);
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            starts.push(dir.to_path_buf());
        }
    }
    for start in starts {
        let mut dir = start;
        for _ in 0..8 {
            if dir.join("frontend").is_dir() && dir.join("kova-desktop").is_dir() {
                return Ok(dir);
            }
            if !dir.pop() {
                break;
            }
        }
    }
    Err("Could not find the project folder (one that contains frontend/ and kova-desktop/)".to_string())
}

#[tauri::command]
fn project_root() -> Result<String, String> {
    find_project_root().map(|p| p.to_string_lossy().to_string())
}

/// Turns a project name into a safe folder name: lowercase letters, digits and single dashes.
fn project_slug(name: &str) -> Result<String, String> {
    let mut slug = String::new();
    let mut last_dash = false;
    for ch in name.trim().chars() {
        if ch.is_ascii_alphanumeric() {
            slug.push(ch.to_ascii_lowercase());
            last_dash = false;
        } else if !last_dash && !slug.is_empty() {
            slug.push('-');
            last_dash = true;
        }
    }
    let capped: String = slug.chars().take(60).collect();
    let slug = capped.trim_end_matches('-').to_string();
    if slug.is_empty() {
        return Err("Use at least one letter or number in the project name".to_string());
    }
    Ok(slug)
}

fn html_escape(text: &str) -> String {
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
        .replace('\'', "&#39;")
}

/// Config files the starter needs. Without tsconfig.json and next.config.ts, Next.js dev fails on new projects.
const TSCONFIG_TEXT: &str = r#"{
  "compilerOptions": {
    "target": "ES2017",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./src/*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
"#;

const NEXT_CONFIG_TEXT: &str = "import type { NextConfig } from \"next\";

const nextConfig: NextConfig = {};

export default nextConfig;
";

/// Creates `<root>/projects/<slug>` with a small Next.js starter. Refuses to overwrite an existing folder.
fn create_project_in(root: &Path, name: &str) -> Result<PathBuf, String> {
    let slug = project_slug(name)?;
    let title = name.trim();
    let dir = root.join("projects").join(&slug);
    if dir.exists() {
        return Err(format!("A project folder named '{}' already exists", slug));
    }

    let package = serde_json::json!({
        "name": slug,
        "private": true,
        "version": "0.1.0",
        "scripts": {
            "dev": "next dev -p 3001",
            "build": "next build",
            "start": "next start"
        },
        "dependencies": {
            "next": "15.5.29",
            "react": "^19.0.0",
            "react-dom": "^19.0.0"
        },
        "devDependencies": {
            "typescript": "^5.7.2",
            "@types/react": "^19.0.1",
            "@types/react-dom": "^19.0.1",
            "@types/node": "^22.10.1"
        }
    });
    let package_text = serde_json::to_string_pretty(&package).map_err(|e| e.to_string())?;

    let title_js = serde_json::to_string(title).map_err(|e| e.to_string())?;
    let layout_text = [
        format!("export const metadata = {{ title: {} }};", title_js),
        String::new(),
        "export default function RootLayout({ children }: { children: React.ReactNode }) {".to_string(),
        "  return (".to_string(),
        "    <html lang=\"en\">".to_string(),
        "      <body>{children}</body>".to_string(),
        "    </html>".to_string(),
        "  );".to_string(),
        "}".to_string(),
        String::new(),
    ]
    .join("\n");

    let page_text = [
        "export default function Home() {".to_string(),
        "  return (".to_string(),
        "    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#09090b', color: '#f4f4f5', fontFamily: 'sans-serif' }}>".to_string(),
        format!("      <h1>{}</h1>", html_escape(title)),
        "    </main>".to_string(),
        "  );".to_string(),
        "}".to_string(),
        String::new(),
    ]
    .join("\n");

    let readme_text = format!(
        "# {}\n\nStarter created by Kova.\n\n```\nnpm install\nnpm run dev\n```\n\nThe site opens at http://localhost:3001\n",
        title
    );

    fs::create_dir_all(dir.join("src").join("app")).map_err(|e| format!("Could not create the project folder: {}", e))?;
    fs::write(dir.join("package.json"), package_text + "\n").map_err(|e| e.to_string())?;
    fs::write(dir.join("README.md"), readme_text).map_err(|e| e.to_string())?;
    fs::write(dir.join("tsconfig.json"), TSCONFIG_TEXT).map_err(|e| e.to_string())?;
    fs::write(dir.join("next.config.ts"), NEXT_CONFIG_TEXT).map_err(|e| e.to_string())?;
    fs::write(dir.join("src").join("app").join("layout.tsx"), layout_text).map_err(|e| e.to_string())?;
    fs::write(dir.join("src").join("app").join("page.tsx"), page_text).map_err(|e| e.to_string())?;
    Ok(dir)
}

#[tauri::command]
fn create_project(name: String) -> Result<String, String> {
    let root = find_project_root()?;
    create_project_in(&root, &name).map(|p| p.to_string_lossy().to_string())
}

/// Dev servers started for projects, keyed by project folder. Holds the port and the running process.
#[derive(Default)]
struct ProjectServers(Mutex<HashMap<String, (u16, Child)>>);

/// Status code of a GET / on 127.0.0.1:port, or None if nothing answers.
fn http_status(port: u16) -> Option<u16> {
    let addr: SocketAddr = format!("127.0.0.1:{}", port).parse().ok()?;
    let mut stream = TcpStream::connect_timeout(&addr, Duration::from_millis(800)).ok()?;
    stream.set_read_timeout(Some(Duration::from_secs(20))).ok()?;
    stream.set_write_timeout(Some(Duration::from_secs(5))).ok()?;
    let request = format!("GET / HTTP/1.1\r\nHost: 127.0.0.1:{}\r\nConnection: close\r\n\r\n", port);
    stream.write_all(request.as_bytes()).ok()?;
    let mut buf = [0u8; 64];
    let n = stream.read(&mut buf).ok()?;
    String::from_utf8_lossy(&buf[..n]).split_whitespace().nth(1)?.parse().ok()
}

fn port_is_free(port: u16) -> bool {
    TcpListener::bind(("127.0.0.1", port)).is_ok()
}

/// Starts the project's own Next.js dev server (installing packages on first run) and returns its URL.
/// Reuses a server it already started for that folder.
fn start_preview_blocking(app: tauri::AppHandle, path: String) -> Result<String, String> {
    let dir = PathBuf::from(&path);
    if !dir.join("package.json").is_file() {
        return Err("That folder has no package.json, so there is nothing to run.".to_string());
    }
    let servers = app.state::<ProjectServers>();

    {
        let mut map = servers.0.lock().map_err(|e| e.to_string())?;
        if let Some((port, child)) = map.get_mut(&path) {
            let port = *port;
            if matches!(child.try_wait(), Ok(None)) && http_status(port).is_some() {
                return Ok(format!("http://localhost:{}", port));
            }
        }
        map.remove(&path);
    }

    if !dir.join("node_modules").is_dir() {
        let status = Command::new("cmd")
            .args(["/C", "npm install --no-audit --no-fund"])
            .current_dir(&dir)
            .status()
            .map_err(|e| format!("Could not run npm: {}", e))?;
        if !status.success() {
            return Err("npm install failed. Check the project folder and your internet connection.".to_string());
        }
    }

    let used: Vec<u16> = servers.0.lock().map_err(|e| e.to_string())?.values().map(|(p, _)| *p).collect();
    let port = (3001u16..3100)
        .find(|p| !used.contains(p) && port_is_free(*p))
        .ok_or_else(|| "No free port between 3001 and 3099 for the preview.".to_string())?;

    let mut child = Command::new("cmd")
        .args(["/C", &format!("npx next dev -p {}", port)])
        .current_dir(&dir)
        .spawn()
        .map_err(|e| format!("Could not start the dev server: {}", e))?;

    for _ in 0..180 {
        if let Some(code) = http_status(port) {
            if code < 500 {
                servers.0.lock().map_err(|e| e.to_string())?.insert(path.clone(), (port, child));
                return Ok(format!("http://localhost:{}", port));
            }
        }
        if let Ok(Some(_)) = child.try_wait() {
            return Err("The dev server stopped on start. Open the project folder and run `npm run dev` to see the error.".to_string());
        }
        std::thread::sleep(Duration::from_secs(1));
    }
    let _ = child.kill();
    Err("The dev server did not answer within 3 minutes.".to_string())
}

#[tauri::command]
async fn start_project_preview(app: tauri::AppHandle, path: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || start_preview_blocking(app, path))
        .await
        .map_err(|e| format!("Preview task failed: {}", e))?
}

#[cfg(test)]
mod project_tests {
    use super::*;

    #[test]
    fn slug_rules() {
        assert_eq!(project_slug("  Acme Co. Site!  ").unwrap(), "acme-co-site");
        assert_eq!(project_slug("NeoFin Agency").unwrap(), "neofin-agency");
        assert!(project_slug("!!!").is_err());
    }

    #[test]
    fn creates_starter_and_refuses_duplicates() {
        let root = std::env::temp_dir().join(format!("kova-project-test-{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(&root).unwrap();

        let dir = create_project_in(&root, "Test Shop <demo>").unwrap();
        assert!(dir.join("package.json").is_file());
        assert!(dir.join("README.md").is_file());
        assert!(dir.join("src").join("app").join("layout.tsx").is_file());
        let page = fs::read_to_string(dir.join("src").join("app").join("page.tsx")).unwrap();
        assert!(page.contains("Test Shop &lt;demo&gt;"));
        assert!(create_project_in(&root, "Test Shop <demo>").is_err());

        fs::remove_dir_all(&root).unwrap();
    }
}


#[tauri::command]
fn read_file_content(file_path: String) -> Result<String, String> {
    fs::read_to_string(&file_path).map_err(|e| format!("Failed to read {}: {}", file_path, e))
}

#[tauri::command]
fn write_file_content(file_path: String, content: String) -> Result<bool, String> {
    let p = Path::new(&file_path);
    // Refuse any path that climbs out with `..` (e.g. "..\\..\\Startup\\x.bat").
    if p.components().any(|c| matches!(c, std::path::Component::ParentDir)) {
        return Err(format!("Refusing to write {}: path contains '..'", file_path));
    }
    if let Some(parent) = p.parent() {
        let _ = fs::create_dir_all(parent);
    }
    fs::write(&file_path, content)
        .map(|_| true)
        .map_err(|e| format!("Failed to write {}: {}", file_path, e))
}

#[tauri::command]
fn list_dir_files(dir_path: String) -> Result<Vec<String>, String> {
    let mut results = Vec::new();
    let root = PathBuf::from(&dir_path);
    if !root.exists() {
        return Ok(results);
    }
    
    fn visit_dirs(dir: &Path, results: &mut Vec<String>, root: &Path) {
        if let Ok(entries) = fs::read_dir(dir) {
            for entry in entries.flatten() {
                let path = entry.path();
                let file_name = path.file_name().and_then(|n| n.to_str()).unwrap_or("");
                if file_name == "node_modules" || file_name == ".git" || file_name == ".next" || file_name == "dist" || file_name == "vendor" {
                    continue;
                }
                if path.is_dir() {
                    visit_dirs(&path, results, root);
                } else if let Ok(rel) = path.strip_prefix(root) {
                    results.push(rel.to_string_lossy().replace('\\', "/"));
                }
            }
        }
    }

    visit_dirs(&root, &mut results, &root);
    results.sort();
    Ok(results)
}

#[tauri::command]
fn execute_command(cmd: String, cwd: Option<String>) -> Result<String, String> {
    let mut command = Command::new("powershell");
    command.args(["-NoProfile", "-Command", &cmd]);
    if let Some(dir) = cwd {
        command.current_dir(dir);
    }
    match command.output() {
        Ok(output) => {
            let stdout = String::from_utf8_lossy(&output.stdout).to_string();
            let stderr = String::from_utf8_lossy(&output.stderr).to_string();
            if output.status.success() {
                Ok(stdout)
            } else {
                Err(format!("Error (code {:?}): {}\n{}", output.status.code(), stdout, stderr))
            }
        }
        Err(e) => Err(format!("Failed to execute command: {}", e)),
    }
}





#[tauri::command]
fn check_wp_status() -> Result<bool, String> {
    let addr: SocketAddr = "127.0.0.1:8000".parse().map_err(|e| format!("{}", e))?;
    match TcpStream::connect_timeout(&addr, Duration::from_millis(500)) {
        Ok(_) => Ok(true),
        Err(_) => Ok(false),
    }
}




#[tauri::command]
fn export_project_zip(workspace_path: String) -> Result<String, String> {
    let home = std::env::var("USERPROFILE").unwrap_or_else(|_| ".".to_string());
    let dest_path = format!("{}\\Downloads\\kova-site-export.zip", home);

    let script = format!(
        "Compress-Archive -Path '{}\\src', '{}\\package.json', '{}\\tsconfig.json' -DestinationPath '{}' -Force",
        workspace_path.replace('\'', "''"),
        workspace_path.replace('\'', "''"),
        workspace_path.replace('\'', "''"),
        dest_path.replace('\'', "''")
    );

    let output = Command::new("powershell")
        .args(["-NoProfile", "-Command", &script])
        .output()
        .map_err(|e| format!("Failed to run export: {}", e))?;

    if output.status.success() {
        Ok(dest_path)
    } else {
        Err(String::from_utf8_lossy(&output.stderr).to_string())
    }
}

/// Fixed-argument `git diff HEAD` for the diff panel. No shell, no caller-supplied args.
#[tauri::command]
fn git_diff_head(cwd: String) -> Result<String, String> {
    let output = Command::new("git")
        .args(["-C", &cwd, "diff", "HEAD"])
        .output()
        .map_err(|e| format!("Failed to run git: {}", e))?;
    if output.status.success() {
        Ok(String::from_utf8_lossy(&output.stdout).to_string())
    } else {
        Err(String::from_utf8_lossy(&output.stderr).to_string())
    }
}

/// Local address of Kova's own engine (the Laravel API started by the launcher).
const KOVA_API_HOST: &str = "127.0.0.1:8001";

/// Reads KOVA_API_TOKEN from kova-server/.env. The token stays in Rust and never reaches the web view.
fn kova_api_token() -> Result<String, String> {
    let root = find_project_root()?;
    let text = fs::read_to_string(root.join("kova-server").join(".env"))
        .map_err(|_| "kova-server/.env was not found. Set up the Kova server first.".to_string())?;
    for line in text.lines() {
        if let Some(value) = line.strip_prefix("KOVA_API_TOKEN=") {
            let token = value.trim().trim_matches('"').to_string();
            if !token.is_empty() {
                return Ok(token);
            }
        }
    }
    Err("KOVA_API_TOKEN is missing in kova-server/.env".to_string())
}

fn find_bytes(hay: &[u8], from: usize, needle: &[u8]) -> Option<usize> {
    if from >= hay.len() {
        return None;
    }
    hay[from..].windows(needle.len()).position(|w| w == needle).map(|p| p + from)
}

/// Decodes a chunked HTTP body. Works on bytes, so multi-byte characters are never split.
fn decode_chunked(data: &[u8]) -> Vec<u8> {
    let mut out = Vec::new();
    let mut pos = 0;
    while let Some(line_end) = find_bytes(data, pos, b"\r\n") {
        let size_text = String::from_utf8_lossy(&data[pos..line_end]).to_string();
        let size = usize::from_str_radix(size_text.split(';').next().unwrap_or("").trim(), 16).unwrap_or(0);
        if size == 0 {
            break;
        }
        let start = line_end + 2;
        let end = (start + size).min(data.len());
        out.extend_from_slice(&data[start..end]);
        pos = end + 2;
    }
    out
}

/// One HTTP/1.1 request to the local Kova server. Returns (status, body).
fn kova_http(method: &str, path: &str, token: Option<&str>, body: Option<&str>, timeout_secs: u64) -> Result<(u16, String), String> {
    local_http(
        KOVA_API_HOST,
        KOVA_API_HOST,
        "The Kova server is not running on port 8001. Start the app with launch-desktop.bat.",
        method,
        path,
        token,
        body,
        timeout_secs,
    )
}

/// The Kova site (pages, editor and engine) runs on port 3000.
const KOVA_SITE_ADDR: &str = "127.0.0.1:3000";
/// Sent as the Host header: the site only accepts page edits from localhost.
const KOVA_SITE_HOST: &str = "localhost:3000";

/// One HTTP/1.1 request to a local service. Returns (status, body).
fn local_http(
    addr_text: &str,
    host_header: &str,
    offline_message: &str,
    method: &str,
    path: &str,
    token: Option<&str>,
    body: Option<&str>,
    timeout_secs: u64,
) -> Result<(u16, String), String> {
    let addr: SocketAddr = addr_text.parse().map_err(|e| format!("{}", e))?;
    let mut stream = TcpStream::connect_timeout(&addr, Duration::from_secs(3)).map_err(|_| offline_message.to_string())?;
    stream.set_read_timeout(Some(Duration::from_secs(timeout_secs))).map_err(|e| e.to_string())?;
    stream.set_write_timeout(Some(Duration::from_secs(10))).map_err(|e| e.to_string())?;

    let payload = body.unwrap_or("");
    let mut request = format!(
        "{} {} HTTP/1.1\r\nHost: {}\r\nAccept: application/json\r\nConnection: close\r\nContent-Length: {}\r\n",
        method, path, host_header, payload.len()
    );
    if body.is_some() {
        request.push_str("Content-Type: application/json\r\n");
    }
    if let Some(value) = token {
        request.push_str(&format!("Authorization: Bearer {}\r\n", value));
    }
    request.push_str("\r\n");
    request.push_str(payload);
    stream.write_all(request.as_bytes()).map_err(|e| e.to_string())?;

    let mut raw = Vec::new();
    stream.read_to_end(&mut raw).map_err(|e| format!("No reply from the Kova server: {}", e))?;

    let header_end = find_bytes(&raw, 0, b"\r\n\r\n").unwrap_or(raw.len());
    let head = String::from_utf8_lossy(&raw[..header_end]).to_string();
    let status: u16 = head
        .lines()
        .next()
        .and_then(|line| line.split_whitespace().nth(1))
        .and_then(|code| code.parse().ok())
        .unwrap_or(0);
    let chunked = head.to_ascii_lowercase().contains("transfer-encoding: chunked");
    let body_bytes = raw.get(header_end + 4..).unwrap_or(&[]);
    let body_text = if chunked {
        String::from_utf8_lossy(&decode_chunked(body_bytes)).to_string()
    } else {
        String::from_utf8_lossy(body_bytes).to_string()
    };
    Ok((status, body_text))
}

/// True when the Kova server answers its health check.
#[tauri::command]
fn kova_engine_status() -> Result<bool, String> {
    Ok(matches!(kova_http("GET", "/up", None, None, 5), Ok((200, _))))
}

/// Sends one chat turn to Kova's engine and returns the JSON reply as text.
#[tauri::command]
async fn kova_chat(payload: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let token = kova_api_token()?;
        let (status, body) = kova_http("POST", "/api/v1/lab/chat", Some(&token), Some(&payload), 600)?;
        if (200..300).contains(&status) {
            Ok(body)
        } else {
            Err(format!("Kova server error ({}): {}", status, body))
        }
    })
    .await
    .map_err(|e| format!("Chat task failed: {}", e))?
}

/// Calls the Kova site's page and engine API (only paths under /api/kova/).
/// Returns {"status": number, "body": text} so the app can read error messages too.
#[tauri::command]
async fn kova_site(method: String, path: String, body: Option<String>) -> Result<String, String> {
    let method = method.to_ascii_uppercase();
    if !matches!(method.as_str(), "GET" | "POST" | "PUT") {
        return Err("Unsupported method.".into());
    }
    if !path.starts_with("/api/kova/") || path.contains("..") || path.chars().any(|c| c.is_whitespace() || c.is_control()) {
        return Err("Only Kova page and engine requests are allowed.".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        let (status, text) = local_http(
            KOVA_SITE_ADDR,
            KOVA_SITE_HOST,
            "The Kova site is not running on port 3000. Start the app with launch-desktop.bat.",
            &method,
            &path,
            None,
            body.as_deref(),
            330,
        )?;
        Ok(serde_json::json!({ "status": status, "body": text }).to_string())
    })
    .await
    .map_err(|e| format!("Request task failed: {}", e))?
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .manage(ProjectServers::default())
        .setup(|app| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.show();
                let _ = w.set_focus();
            } else {
                let _ = tauri::WebviewWindowBuilder::new(
                    app,
                    "main",
                    tauri::WebviewUrl::default()
                )
                .title("Kova")
                .inner_size(1440.0, 900.0)
                .min_inner_size(1024.0, 680.0)
                .center()
                .visible(true)
                .build();
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            read_file_content,
            write_file_content,
            list_dir_files,
            execute_command,
            git_diff_head,
            project_root,
            create_project,
            kova_chat,
            kova_site,
            kova_engine_status,
            start_project_preview,
            export_project_zip,
            check_wp_status,
])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
