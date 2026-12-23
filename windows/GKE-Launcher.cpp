#define _WIN32_WINNT 0x0601
#define WINVER 0x0601
#include <winsock2.h>
#include <windows.h>
#include <shellapi.h>
#include <commctrl.h>
#include <string>
#include <atomic>
#include <sstream>

#pragma comment(lib, "ws2_32.lib")
#pragma comment(lib, "shell32.lib")
#pragma comment(lib, "comctl32.lib")

static const int ID_OPEN = 1001;
static const int ID_COPY = 1002;
static std::atomic<bool> g_running{true};
static SOCKET g_listener = INVALID_SOCKET;
static unsigned short g_port = 0;
static HANDLE g_ready = nullptr;
static HWND g_window = nullptr;
static HFONT g_font = nullptr;
static HFONT g_titleFont = nullptr;
static std::wstring g_url;

struct EmbeddedResource {
    const BYTE* data;
    DWORD size;
    const char* mime;
};

static EmbeddedResource FindEmbedded(int id, const char* mime) {
    HMODULE module = GetModuleHandleW(nullptr);
    HRSRC resource = FindResourceW(module, MAKEINTRESOURCEW(id), RT_RCDATA);
    if (!resource) return {nullptr, 0, mime};
    HGLOBAL loaded = LoadResource(module, resource);
    if (!loaded) return {nullptr, 0, mime};
    const BYTE* bytes = static_cast<const BYTE*>(LockResource(loaded));
    DWORD size = SizeofResource(module, resource);
    return {bytes, size, mime};
}

static bool SendAll(SOCKET client, const char* bytes, size_t length) {
    size_t sent = 0;
    while (sent < length) {
        int n = send(client, bytes + sent, static_cast<int>(length - sent), 0);
        if (n <= 0) return false;
        sent += static_cast<size_t>(n);
    }
    return true;
}

static EmbeddedResource ResolvePath(const std::string& path) {
    if (path == "/" || path == "/index.html") return FindEmbedded(101, "text/html; charset=utf-8");
    if (path == "/styles.css") return FindEmbedded(102, "text/css; charset=utf-8");
    if (path == "/app.js") return FindEmbedded(103, "text/javascript; charset=utf-8");
    if (path == "/data/gke-dashboard.js") return FindEmbedded(104, "text/javascript; charset=utf-8");
    return {nullptr, 0, "text/plain; charset=utf-8"};
}

static DWORD WINAPI HttpServerThread(LPVOID) {
    WSADATA wsa{};
    if (WSAStartup(MAKEWORD(2, 2), &wsa) != 0) {
        SetEvent(g_ready);
        return 1;
    }

    SOCKET server = socket(AF_INET, SOCK_STREAM, IPPROTO_TCP);
    if (server == INVALID_SOCKET) {
        WSACleanup();
        SetEvent(g_ready);
        return 1;
    }

    sockaddr_in address{};
    address.sin_family = AF_INET;
    address.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
    address.sin_port = 0;

    if (bind(server, reinterpret_cast<sockaddr*>(&address), sizeof(address)) == SOCKET_ERROR ||
        listen(server, SOMAXCONN) == SOCKET_ERROR) {
        closesocket(server);
        WSACleanup();
        SetEvent(g_ready);
        return 1;
    }

    int addressLength = sizeof(address);
    if (getsockname(server, reinterpret_cast<sockaddr*>(&address), &addressLength) == SOCKET_ERROR) {
        closesocket(server);
        WSACleanup();
        SetEvent(g_ready);
        return 1;
    }

    g_listener = server;
    g_port = ntohs(address.sin_port);
    SetEvent(g_ready);

    while (g_running.load()) {
        SOCKET client = accept(server, nullptr, nullptr);
        if (client == INVALID_SOCKET) {
            if (!g_running.load()) break;
            continue;
        }

        char request[8192]{};
        int received = recv(client, request, sizeof(request) - 1, 0);
        if (received <= 0) {
            closesocket(client);
            continue;
        }

        std::string firstLine(request, static_cast<size_t>(received));
        size_t lineEnd = firstLine.find("\r\n");
        if (lineEnd != std::string::npos) firstLine.resize(lineEnd);

        std::istringstream parser(firstLine);
        std::string method, path, protocol;
        parser >> method >> path >> protocol;

        size_t query = path.find('?');
        if (query != std::string::npos) path.resize(query);

        if (method == "GET" || method == "HEAD") {
            EmbeddedResource resource = ResolvePath(path);
            if (resource.data && resource.size) {
                std::ostringstream header;
                header << "HTTP/1.1 200 OK\r\n"
                       << "Content-Type: " << resource.mime << "\r\n"
                       << "Content-Length: " << resource.size << "\r\n"
                       << "Cache-Control: no-store\r\n"
                       << "X-Content-Type-Options: nosniff\r\n"
                       << "Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' https://gke-mobile.gke-global-knowledge.workers.dev; img-src 'self' data:; object-src 'none'; base-uri 'self'\r\n"
                       << "Connection: close\r\n\r\n";
                const std::string h = header.str();
                SendAll(client, h.data(), h.size());
                if (method != "HEAD") SendAll(client, reinterpret_cast<const char*>(resource.data), resource.size);
            } else {
                const char* body = "Not found";
                std::ostringstream header;
                header << "HTTP/1.1 404 Not Found\r\nContent-Type: text/plain; charset=utf-8\r\n"
                       << "Content-Length: " << strlen(body) << "\r\nConnection: close\r\n\r\n";
                const std::string h = header.str();
                SendAll(client, h.data(), h.size());
                SendAll(client, body, strlen(body));
            }
        } else {
            const char* body = "Method not allowed";
            std::ostringstream header;
            header << "HTTP/1.1 405 Method Not Allowed\r\nContent-Type: text/plain; charset=utf-8\r\n"
                   << "Content-Length: " << strlen(body) << "\r\nConnection: close\r\n\r\n";
            const std::string h = header.str();
            SendAll(client, h.data(), h.size());
            SendAll(client, body, strlen(body));
        }
        shutdown(client, SD_BOTH);
        closesocket(client);
    }

    if (server != INVALID_SOCKET) closesocket(server);
    g_listener = INVALID_SOCKET;
    WSACleanup();
    return 0;
}

static void OpenWorkspace() {
    if (g_url.empty()) return;
    ShellExecuteW(nullptr, L"open", g_url.c_str(), nullptr, nullptr, SW_SHOWNORMAL);
}

static void CopyUrl() {
    if (g_url.empty() || !OpenClipboard(g_window)) return;
    EmptyClipboard();
    const size_t bytes = (g_url.size() + 1) * sizeof(wchar_t);
    HGLOBAL memory = GlobalAlloc(GMEM_MOVEABLE, bytes);
    if (memory) {
        void* target = GlobalLock(memory);
        if (target) {
            memcpy(target, g_url.c_str(), bytes);
            GlobalUnlock(memory);
            SetClipboardData(CF_UNICODETEXT, memory);
        } else {
            GlobalFree(memory);
        }
    }
    CloseClipboard();
}

static HWND AddText(HWND parent, const wchar_t* text, int x, int y, int w, int h, HFONT font, DWORD style = SS_LEFT) {
    HWND control = CreateWindowExW(0, L"STATIC", text, WS_CHILD | WS_VISIBLE | style,
        x, y, w, h, parent, nullptr, GetModuleHandleW(nullptr), nullptr);
    SendMessageW(control, WM_SETFONT, reinterpret_cast<WPARAM>(font), TRUE);
    return control;
}

static HWND AddButton(HWND parent, int id, const wchar_t* label, int x, int y, int w) {
    HWND control = CreateWindowExW(0, L"BUTTON", label, WS_CHILD | WS_VISIBLE | BS_PUSHBUTTON,
        x, y, w, 38, parent, reinterpret_cast<HMENU>(static_cast<INT_PTR>(id)),
        GetModuleHandleW(nullptr), nullptr);
    SendMessageW(control, WM_SETFONT, reinterpret_cast<WPARAM>(g_font), TRUE);
    return control;
}

static LRESULT CALLBACK WindowProc(HWND hwnd, UINT message, WPARAM wParam, LPARAM lParam) {
    switch (message) {
    case WM_CREATE: {
        g_window = hwnd;
        g_font = CreateFontW(17, 0, 0, 0, FW_NORMAL, FALSE, FALSE, FALSE, DEFAULT_CHARSET,
            OUT_DEFAULT_PRECIS, CLIP_DEFAULT_PRECIS, CLEARTYPE_QUALITY, DEFAULT_PITCH | FF_DONTCARE, L"Tahoma");
        g_titleFont = CreateFontW(24, 0, 0, 0, FW_BOLD, FALSE, FALSE, FALSE, DEFAULT_CHARSET,
            OUT_DEFAULT_PRECIS, CLIP_DEFAULT_PRECIS, CLEARTYPE_QUALITY, DEFAULT_PITCH | FF_DONTCARE, L"Tahoma");

        AddText(hwnd, L"unboxDevelopersClub  |  GLOBAL KNOWLEDGE ENGINE", 24, 20, 550, 34, g_titleFont, SS_CENTER);
        AddText(hwnd, L"رابط یکپارچهٔ پژوهش · نسخهٔ ویندوز ۱٫۴", 24, 59, 550, 27, g_font, SS_CENTER);
        AddText(hwnd, L"رابط گراف دانش، اطلس تاریخی، پوشش منابع و ارزیابی شواهد در مرورگر پیش‌فرض باز می‌شود.", 30, 106, 540, 42, g_font, SS_CENTER);
        AddText(hwnd, L"نشانی محلی:", 30, 162, 85, 25, g_font, SS_RIGHT);
        AddText(hwnd, g_url.c_str(), 122, 162, 430, 25, g_font, SS_LEFT);
        AddButton(hwnd, ID_OPEN, L"باز کردن محیط GKE", 32, 211, 250);
        AddButton(hwnd, ID_COPY, L"کپی نشانی محلی", 302, 211, 250);
        AddText(hwnd, L"سرور فقط روی رایانهٔ محلی (127.0.0.1) گوش می‌دهد؛ برای عملیات ابری کلید API را داخل رابط وارد کنید.", 25, 270, 550, 42, g_font, SS_CENTER);
        return 0;
    }
    case WM_COMMAND:
        if (LOWORD(wParam) == ID_OPEN) { OpenWorkspace(); return 0; }
        if (LOWORD(wParam) == ID_COPY) { CopyUrl(); return 0; }
        break;
    case WM_DESTROY:
        g_running.store(false);
        if (g_listener != INVALID_SOCKET) {
            shutdown(g_listener, SD_BOTH);
            closesocket(g_listener);
            g_listener = INVALID_SOCKET;
        }
        if (g_font) DeleteObject(g_font);
        if (g_titleFont) DeleteObject(g_titleFont);
        PostQuitMessage(0);
        return 0;
    }
    return DefWindowProcW(hwnd, message, wParam, lParam);
}

int WINAPI wWinMain(HINSTANCE instance, HINSTANCE, LPWSTR, int show) {
    g_ready = CreateEventW(nullptr, TRUE, FALSE, nullptr);
    if (!g_ready) return 2;
    HANDLE server = CreateThread(nullptr, 0, HttpServerThread, nullptr, 0, nullptr);
    if (!server) {
        CloseHandle(g_ready);
        return 3;
    }
    WaitForSingleObject(g_ready, 7000);
    CloseHandle(g_ready);
    g_ready = nullptr;
    CloseHandle(server);

    if (g_port == 0) {
        MessageBoxW(nullptr, L"راه‌اندازی وب‌سرور محلی ناموفق بود.", L"GKE", MB_OK | MB_ICONERROR);
        return 4;
    }

    g_url = L"http://127.0.0.1:" + std::to_wstring(g_port) + L"/";

    WNDCLASSEXW wc{};
    wc.cbSize = sizeof(wc);
    wc.lpfnWndProc = WindowProc;
    wc.hInstance = instance;
    wc.hCursor = LoadCursorW(nullptr, IDC_ARROW);
    wc.hbrBackground = reinterpret_cast<HBRUSH>(COLOR_WINDOW + 1);
    wc.lpszClassName = L"GKEWorkspaceLauncher13";
    wc.hIcon = LoadIconW(nullptr, IDI_APPLICATION);
    if (!RegisterClassExW(&wc)) return 5;

    HWND hwnd = CreateWindowExW(WS_EX_APPWINDOW, wc.lpszClassName,
        L"unboxDevelopersClub | GKE Workspace", WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU | WS_MINIMIZEBOX,
        CW_USEDEFAULT, CW_USEDEFAULT, 620, 365, nullptr, nullptr, instance, nullptr);
    if (!hwnd) return 6;

    ShowWindow(hwnd, show);
    UpdateWindow(hwnd);
    OpenWorkspace();

    MSG msg{};
    while (GetMessageW(&msg, nullptr, 0, 0) > 0) {
        TranslateMessage(&msg);
        DispatchMessageW(&msg);
    }
    return static_cast<int>(msg.wParam);
}
