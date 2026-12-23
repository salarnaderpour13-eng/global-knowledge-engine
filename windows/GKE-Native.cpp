#define _WIN32_WINNT 0x0601
#define WINVER 0x0601
#include <windows.h>
#include <windowsx.h>
#include <commdlg.h>
#include <shellapi.h>
#include <commctrl.h>
#include <wininet.h>
#include <wincrypt.h>
#include <shlobj.h>
#include <shellapi.h>
#include <string>
#include <vector>
#include <map>
#include <set>
#include <algorithm>
#include <cmath>
#include <sstream>
#include <fstream>
#include <thread>
#include <mutex>
#include <atomic>
#include <memory>
#include <iomanip>
#include <cwctype>
#include "gke_native_data.h"

#pragma comment(lib, "comctl32.lib")
#pragma comment(lib, "comdlg32.lib")
#pragma comment(lib, "wininet.lib")
#pragma comment(lib, "crypt32.lib")
#pragma comment(lib, "shell32.lib")
#pragma comment(lib, "ole32.lib")

// -----------------------------------------------------------------------------
// Native Win32 GKE Workspace. No browser, HTML, WebView, or external UI runtime.
// -----------------------------------------------------------------------------

static const COLORREF C_BG       = RGB(7, 12, 19);
static const COLORREF C_TOP      = RGB(9, 16, 25);
static const COLORREF C_SIDE     = RGB(10, 19, 29);
static const COLORREF C_PANEL    = RGB(15, 26, 39);
static const COLORREF C_PANEL2   = RGB(18, 32, 47);
static const COLORREF C_PANEL3   = RGB(22, 42, 59);
static const COLORREF C_LINE     = RGB(39, 61, 79);
static const COLORREF C_TEXT     = RGB(229, 241, 249);
static const COLORREF C_MUTED    = RGB(139, 162, 181);
static const COLORREF C_DIM      = RGB(96, 122, 144);
static const COLORREF C_CYAN     = RGB(100, 214, 226);
static const COLORREF C_BLUE     = RGB(108, 169, 239);
static const COLORREF C_AMBER    = RGB(232, 190, 94);
static const COLORREF C_GREEN    = RGB(105, 208, 166);
static const COLORREF C_VIOLET   = RGB(172, 150, 239);
static const COLORREF C_RED      = RGB(228, 134, 134);

static const int PAGE_HOME = 0;
static const int PAGE_GRAPH = 1;
static const int PAGE_HISTORY = 2;
static const int PAGE_SOURCES = 3;
static const int PAGE_EVIDENCE = 4;
static const int PAGE_IMPORT = 5;
static const int PAGE_MANUAL = 6;
static const int PAGE_RECORDS = 7;
static const int PAGE_PROJECT_GRAPH = 8;
static const int PAGE_PROJECTS = 9;
static const int PAGE_MODELS = 10;
static const int PAGE_SETTINGS = 11;
static const UINT WM_GKE_RESULT = WM_APP + 41;
static const UINT WM_GKE_PROJECT_GRAPH_RESULT = WM_APP + 42;

enum {
    IDC_GRAPH_SEARCH = 1101,
    IDC_GRAPH_TOPK,
    IDC_GRAPH_EDGE,
    IDC_GRAPH_FROM,
    IDC_GRAPH_TO,
    IDC_GKE_TOKEN,
    IDC_MODEL_NAME = 1201,
    IDC_MODEL_PROTOCOL,
    IDC_MODEL_ENDPOINT,
    IDC_MODEL_ID,
    IDC_MODEL_KEY,
    IDC_MODEL_PROMPT,
    IDC_MODEL_OUTPUT,
    IDC_IMPORT_PATH = 1301,
    IDC_IMPORT_NOTES,
    IDC_SETTINGS_EXPORT_DIR = 1401,
    IDC_SETTINGS_AUTOSAVE,
    IDC_SETTINGS_CONFIRM,
    IDC_SETTINGS_STARTUP,
    IDC_SETTINGS_GRAPH_NODES,
    IDC_SETTINGS_WELCOME,
    IDC_SETTINGS_FROM,
    IDC_SETTINGS_TO,
    IDC_RECORD_TITLE = 1501,
    IDC_RECORD_AUTHORS,
    IDC_RECORD_YEAR,
    IDC_RECORD_TYPE,
    IDC_RECORD_DOI,
    IDC_RECORD_URL,
    IDC_RECORD_ABSTRACT,
    IDC_RECORD_SEARCH = 1601,
    IDC_PROJECT_GRAPH_SEARCH = 1602,
    IDC_PROJECT_GRAPH_MIN_EDGE = 1603,
    IDC_RECORD_KEYWORDS = 1604
};
enum {
    IDM_NEW_PROJECT = 2001, IDM_OPEN_PROJECT, IDM_SAVE_PROJECT, IDM_SAVE_AS,
    IDM_IMPORT_DATA, IDM_EXPORT_DATA, IDM_SETTINGS, IDM_HELP, IDM_EXIT, IDM_ADD_MANUAL
};

struct ModelProfile {
    std::wstring name;
    std::wstring protocol;
    std::wstring endpoint;
    std::wstring model;
    std::wstring key;
};
struct ImportedRecord {
    std::wstring id, title, authors, year, doi, url, abstractText, type, keywords, language, source;
};
struct GraphPoint { double x=0, y=0; };
struct ProjectGraphNode {
    std::wstring key, label, id;
    int documentFrequency=0, sourceKeywordFrequency=0, titleCandidateFrequency=0, abstractCandidateFrequency=0;
    int globalSnapshotIndex=-1, degree=0;
    std::vector<int> recordIndexes;
    std::vector<std::wstring> sources;
    std::vector<int> years;
    GraphPoint position;
};
struct ProjectGraphEdge {
    int a=0, b=0, documentFrequency=0;
    double jaccard=0;
    bool hasSourceKeyword=false, hasTextCandidate=false;
    std::vector<int> recordIndexes;
};
struct ProjectGraphBuildResult {
    unsigned long long revision=0;
    std::vector<ProjectGraphNode> nodes;
    std::vector<ProjectGraphEdge> edges;
    std::vector<int> order;
    std::wstring error;
    int sourceRecordCount=0, matchedSnapshotCount=0;
};
struct ProjectGraphRequest {
    HWND owner=nullptr;
    unsigned long long revision=0;
    std::vector<ImportedRecord> records;
};
struct UiResult { int kind=0; std::wstring text; };
struct ModelRequest {
    HWND owner=nullptr;
    ModelProfile profile;
    std::wstring prompt;
    int kind=0;
};
struct AppConfig {
    std::wstring gateway = L"https://gke-mobile.gke-global-knowledge.workers.dev";
    std::wstring gatewayToken;
    std::wstring defaultExportFolder;
    std::wstring lastProject;
    bool autoSave = true;
    bool confirmClose = true;
    bool showWelcome = true;
    int startupPage = PAGE_HOME;
    int graphNodeLimit = 1000;
    int defaultStartYear = -600;
    int defaultEndYear = 2026;
    std::vector<ModelProfile> models;
};

static HINSTANCE g_instance=nullptr;
static HWND g_hwnd=nullptr;
static HWND g_controls[16]{};
static HFONT g_font=nullptr, g_fontSmall=nullptr, g_fontBold=nullptr, g_fontTitle=nullptr;
static HBRUSH g_editBrush=nullptr;
static int g_page=PAGE_HOME;
static int g_width=1440, g_height=900;
static int g_selectedNode=0, g_selectedHistory=0, g_selectedModel=-1;
static int g_selectedRecord=-1, g_recordOffset=0;
static int g_selectedProjectConcept=-1, g_projectGraphMinEdge=1;
static unsigned long long g_projectRevision=1, g_projectGraphBuiltRevision=0;
static bool g_projectGraphBusy=false, g_projectGraphStale=true;
static std::vector<ProjectGraphNode> g_projectGraphNodes;
static std::vector<ProjectGraphEdge> g_projectGraphEdges;
static std::vector<int> g_projectGraphOrder;
static int g_graphTopK=1000, g_minEdge=2;
static bool g_showIsolated=false, g_showLabels=true;
static bool g_busy=false;
static bool g_helpVisible=false;
static std::wstring g_status=L"آماده";
static std::wstring g_response;
static std::wstring g_currentProject;
static std::wstring g_lastImportPath;
static std::wstring g_importReport=L"هنوز داده‌ای وارد نشده است.";
static bool g_projectDirty=false;
static std::vector<ImportedRecord> g_importedRecords;
static size_t g_lastImportAdded=0, g_lastImportSkipped=0, g_lastImportDuplicates=0;
static std::vector<int> g_degree;
static std::vector<GraphPoint> g_positions;
static std::vector<int> g_order;
static std::vector<int> g_neighbors;
static AppConfig g_config;
static std::mutex g_configMutex;
static void ChangePage(int page);
static bool AutoSaveProject();
static std::wstring Lower(std::wstring s);
static std::wstring ExtensionOf(const std::wstring& path);
static std::wstring JsonEscape(const std::wstring& value);
static std::wstring CsvCell(const std::wstring& value,wchar_t delimiter=L',');
static bool WriteTextFile(const std::wstring& path,const std::wstring& text,std::wstring& error,bool bom=true);
static void MarkProjectGraphStale();

static std::wstring U8(const char* s) {
    if (!s || !*s) return L"";
    int n = MultiByteToWideChar(CP_UTF8, MB_ERR_INVALID_CHARS, s, -1, nullptr, 0);
    if (n <= 0) n = MultiByteToWideChar(CP_UTF8, 0, s, -1, nullptr, 0);
    if (n <= 0) return L"";
    std::wstring out(static_cast<size_t>(n), L'\0');
    MultiByteToWideChar(CP_UTF8, 0, s, -1, &out[0], n);
    out.resize(static_cast<size_t>(n - 1));
    return out;
}
static std::string Utf8(const std::wstring& s) {
    if (s.empty()) return {};
    int n=WideCharToMultiByte(CP_UTF8,0,s.data(),static_cast<int>(s.size()),nullptr,0,nullptr,nullptr);
    std::string out(static_cast<size_t>(n),'\0');
    WideCharToMultiByte(CP_UTF8,0,s.data(),static_cast<int>(s.size()),&out[0],n,nullptr,nullptr);
    return out;
}
static std::wstring Trim(std::wstring s) {
    size_t a=s.find_first_not_of(L" \t\r\n");
    if(a==std::wstring::npos)return L"";
    size_t b=s.find_last_not_of(L" \t\r\n");
    return s.substr(a,b-a+1);
}
static std::wstring Number(long long n) {
    std::wstring s=std::to_wstring(n);
    for(int i=static_cast<int>(s.size())-3;i>0;i-=3)s.insert(static_cast<size_t>(i),L",");
    return s;
}
static std::wstring SignedYear(int y) {
    if(y<0)return Number(-static_cast<long long>(y))+L" پیش از میلاد";
    if(y==0)return L"نامشخص / قرارداد سال";
    return Number(y)+L" میلادی";
}
static std::wstring ProtocolName(const std::wstring& p) {
    if(p==L"openai")return L"OpenAI-compatible";
    if(p==L"anthropic")return L"Anthropic Messages";
    if(p==L"gemini")return L"Google Gemini";
    return p;
}
static std::wstring AppFolder() {
    wchar_t p[MAX_PATH]{};
    SHGetFolderPathW(nullptr,CSIDL_APPDATA|CSIDL_FLAG_CREATE,nullptr,SHGFP_TYPE_CURRENT,p);
    std::wstring d=p; d+=L"\\unboxDevelopersClub";
    CreateDirectoryW(d.c_str(),nullptr);
    d+=L"\\GKE"; CreateDirectoryW(d.c_str(),nullptr);
    return d;
}
static std::wstring ConfigPath() { return AppFolder()+L"\\windows_native.dat"; }

static std::wstring EscapeField(const std::wstring& s) {
    std::wstring o;
    for(wchar_t c:s){if(c==L'\\')o+=L"\\\\";else if(c==L'\t')o+=L"\\t";else if(c==L'\n')o+=L"\\n";else if(c==L'\r')o+=L"\\r";else o+=c;}
    return o;
}
static std::wstring UnescapeField(const std::wstring& s) {
    std::wstring o; bool esc=false;
    for(wchar_t c:s){if(esc){if(c==L't')o+=L'\t';else if(c==L'n')o+=L'\n';else if(c==L'r')o+=L'\r';else o+=c;esc=false;}else if(c==L'\\')esc=true;else o+=c;}
    if(esc)o+=L'\\';return o;
}
static std::vector<std::wstring> SplitTabs(const std::wstring& line) {
    std::vector<std::wstring> out; size_t p=0;
    for(;;){size_t q=line.find(L'\t',p);if(q==std::wstring::npos){out.push_back(UnescapeField(line.substr(p)));break;}out.push_back(UnescapeField(line.substr(p,q-p)));p=q+1;}
    return out;
}
static void SaveConfig() {
    std::lock_guard<std::mutex> lock(g_configMutex);
    std::wostringstream w;
    w<<L"GKE_NATIVE_CONFIG_2\n";
    w<<L"BASE\t"<<EscapeField(g_config.gateway)<<L"\n";
    w<<L"TOKEN\t"<<EscapeField(g_config.gatewayToken)<<L"\n";
    w<<L"EXPORT_DIR\t"<<EscapeField(g_config.defaultExportFolder)<<L"\n";
    w<<L"LAST_PROJECT\t"<<EscapeField(g_config.lastProject)<<L"\n";
    w<<L"AUTOSAVE\t"<<(g_config.autoSave?1:0)<<L"\n";
    w<<L"CONFIRM_CLOSE\t"<<(g_config.confirmClose?1:0)<<L"\n";
    w<<L"WELCOME\t"<<(g_config.showWelcome?1:0)<<L"\n";
    w<<L"STARTUP_PAGE\t"<<g_config.startupPage<<L"\n";
    w<<L"GRAPH_LIMIT\t"<<g_config.graphNodeLimit<<L"\n";
    w<<L"START_YEAR\t"<<g_config.defaultStartYear<<L"\n";
    w<<L"END_YEAR\t"<<g_config.defaultEndYear<<L"\n";
    for(const auto&m:g_config.models)
        w<<L"MODEL\t"<<EscapeField(m.name)<<L"\t"<<EscapeField(m.protocol)<<L"\t"<<EscapeField(m.endpoint)<<L"\t"<<EscapeField(m.model)<<L"\t"<<EscapeField(m.key)<<L"\n";
    std::string raw=Utf8(w.str());
    DATA_BLOB input{static_cast<DWORD>(raw.size()),reinterpret_cast<BYTE*>(&raw[0])}, encrypted{};
    if(!CryptProtectData(&input,L"GKE native settings",nullptr,nullptr,nullptr,CRYPTPROTECT_UI_FORBIDDEN,&encrypted))return;
    HANDLE f=CreateFileW(ConfigPath().c_str(),GENERIC_WRITE,0,nullptr,CREATE_ALWAYS,FILE_ATTRIBUTE_HIDDEN,nullptr);
    if(f!=INVALID_HANDLE_VALUE){DWORD written=0;WriteFile(f,encrypted.pbData,encrypted.cbData,&written,nullptr);CloseHandle(f);}
    LocalFree(encrypted.pbData);
}
static void LoadConfig() {
    HANDLE f=CreateFileW(ConfigPath().c_str(),GENERIC_READ,FILE_SHARE_READ,nullptr,OPEN_EXISTING,FILE_ATTRIBUTE_NORMAL,nullptr);
    if(f==INVALID_HANDLE_VALUE)return;
    DWORD size=GetFileSize(f,nullptr);if(size==INVALID_FILE_SIZE||size>2*1024*1024){CloseHandle(f);return;}
    std::vector<BYTE> bytes(size);DWORD got=0;ReadFile(f,bytes.data(),size,&got,nullptr);CloseHandle(f);
    if(got!=size)return;
    DATA_BLOB input{size,bytes.data()},plain{};
    if(!CryptUnprotectData(&input,nullptr,nullptr,nullptr,nullptr,CRYPTPROTECT_UI_FORBIDDEN,&plain))return;
    std::string raw(reinterpret_cast<char*>(plain.pbData),plain.cbData);LocalFree(plain.pbData);
    std::wstring content=U8(raw.c_str());std::wistringstream stream(content);std::wstring line;
    std::getline(stream,line);
    bool legacyConfig=(line==L"GKE_NATIVE_CONFIG_1");
    if(!legacyConfig&&line!=L"GKE_NATIVE_CONFIG_2")return;
    while(std::getline(stream,line)){
        auto p=SplitTabs(line);if(p.empty())continue;
        if(p[0]==L"BASE"&&p.size()>1)g_config.gateway=p[1];
        else if(p[0]==L"TOKEN"&&p.size()>1)g_config.gatewayToken=p[1];
        else if(p[0]==L"EXPORT_DIR"&&p.size()>1)g_config.defaultExportFolder=p[1];
        else if(p[0]==L"LAST_PROJECT"&&p.size()>1)g_config.lastProject=p[1];
        else if(p[0]==L"AUTOSAVE"&&p.size()>1)g_config.autoSave=p[1]==L"1";
        else if(p[0]==L"CONFIRM_CLOSE"&&p.size()>1)g_config.confirmClose=p[1]==L"1";
        else if(p[0]==L"WELCOME"&&p.size()>1)g_config.showWelcome=p[1]==L"1";
        else if(p[0]==L"STARTUP_PAGE"&&p.size()>1){
            int page=std::max(0,std::min(11,_wtoi(p[1].c_str())));
            if(legacyConfig&&page>=8)page++;
            g_config.startupPage=std::min(11,page);
        }
        else if(p[0]==L"GRAPH_LIMIT"&&p.size()>1)g_config.graphNodeLimit=std::max(100,std::min(1000,_wtoi(p[1].c_str())));
        else if(p[0]==L"START_YEAR"&&p.size()>1)g_config.defaultStartYear=_wtoi(p[1].c_str());
        else if(p[0]==L"END_YEAR"&&p.size()>1)g_config.defaultEndYear=_wtoi(p[1].c_str());
        else if(p[0]==L"MODEL"&&p.size()>=6){ModelProfile m{p[1],p[2],p[3],p[4],p[5]};g_config.models.push_back(m);}
    }
}

static void SetStatus(const std::wstring& s) {
    g_status=s;
    if(g_hwnd)InvalidateRect(g_hwnd,nullptr,FALSE);
}
static void CreateFonts() {
    g_font=CreateFontW(-17,0,0,0,FW_NORMAL,FALSE,FALSE,FALSE,DEFAULT_CHARSET,OUT_DEFAULT_PRECIS,CLIP_DEFAULT_PRECIS,CLEARTYPE_QUALITY,DEFAULT_PITCH|FF_DONTCARE,L"Tahoma");
    g_fontSmall=CreateFontW(-13,0,0,0,FW_NORMAL,FALSE,FALSE,FALSE,DEFAULT_CHARSET,OUT_DEFAULT_PRECIS,CLIP_DEFAULT_PRECIS,CLEARTYPE_QUALITY,DEFAULT_PITCH|FF_DONTCARE,L"Tahoma");
    g_fontBold=CreateFontW(-16,0,0,0,FW_BOLD,FALSE,FALSE,FALSE,DEFAULT_CHARSET,OUT_DEFAULT_PRECIS,CLIP_DEFAULT_PRECIS,CLEARTYPE_QUALITY,DEFAULT_PITCH|FF_DONTCARE,L"Tahoma");
    g_fontTitle=CreateFontW(-23,0,0,0,FW_BOLD,FALSE,FALSE,FALSE,DEFAULT_CHARSET,OUT_DEFAULT_PRECIS,CLIP_DEFAULT_PRECIS,CLEARTYPE_QUALITY,DEFAULT_PITCH|FF_DONTCARE,L"Tahoma");
    g_editBrush=CreateSolidBrush(RGB(9,18,28));
}
static void AddEdit(HWND parent,int id,DWORD style=ES_AUTOHSCROLL) {
    HWND c=CreateWindowExW(WS_EX_CLIENTEDGE,L"EDIT",L"",WS_CHILD|WS_TABSTOP|ES_LEFT|style,0,0,10,10,parent,reinterpret_cast<HMENU>(static_cast<INT_PTR>(id)),g_instance,nullptr);
    SendMessageW(c,WM_SETFONT,reinterpret_cast<WPARAM>(g_font),TRUE);
    (void)c;
}
static HWND Ctrl(int id) {
    if(id==IDC_GRAPH_SEARCH)return GetDlgItem(g_hwnd,id);
    return GetDlgItem(g_hwnd,id);
}
static void AddCheck(HWND parent,int id,const wchar_t* label) {
    HWND c=CreateWindowExW(0,L"BUTTON",label,WS_CHILD|BS_AUTOCHECKBOX|BS_LEFT|WS_TABSTOP,0,0,10,26,parent,reinterpret_cast<HMENU>(static_cast<INT_PTR>(id)),g_instance,nullptr);
    SendMessageW(c,WM_SETFONT,reinterpret_cast<WPARAM>(g_font),TRUE);
}
static void AddCombo(HWND parent,int id,const std::vector<std::wstring>& values) {
    HWND c=CreateWindowExW(0,L"COMBOBOX",L"",WS_CHILD|WS_TABSTOP|CBS_DROPDOWNLIST|WS_VSCROLL,0,0,10,180,parent,reinterpret_cast<HMENU>(static_cast<INT_PTR>(id)),g_instance,nullptr);
    SendMessageW(c,WM_SETFONT,reinterpret_cast<WPARAM>(g_fontSmall),TRUE);
    for(auto&v:values)SendMessageW(c,CB_ADDSTRING,0,reinterpret_cast<LPARAM>(v.c_str()));
}
static void Place(HWND h,int x,int y,int w,int hgt,bool show=true) {
    if(!h)return;MoveWindow(h,x,y,w,hgt,TRUE);ShowWindow(h,show?SW_SHOW:SW_HIDE);
}
static std::wstring GetText(int id) {
    HWND h=GetDlgItem(g_hwnd,id);if(!h)return L"";
    int n=GetWindowTextLengthW(h);std::wstring s(static_cast<size_t>(n)+1,L'\0');
    GetWindowTextW(h,&s[0],n+1);s.resize(static_cast<size_t>(n));return Trim(s);
}
static void SetText(int id,const std::wstring&s){HWND h=GetDlgItem(g_hwnd,id);if(h)SetWindowTextW(h,s.c_str());}
static int ComboIndex(int id) { return static_cast<int>(SendMessageW(GetDlgItem(g_hwnd,id),CB_GETCURSEL,0,0)); }
static void LayoutControls() {
    if(!g_hwnd)return;
    int left=220, right=(g_page==PAGE_GRAPH?300:22), mainW=std::max(400,g_width-left-right-28);
    int x=left+22, y=174;
    bool graph=(g_page==PAGE_GRAPH), models=(g_page==PAGE_MODELS);
    int formW=std::max(440,(g_width-264-14)/2);
    Place(GetDlgItem(g_hwnd,IDC_GRAPH_SEARCH),x,y,180,30,graph);
    Place(GetDlgItem(g_hwnd,IDC_GRAPH_TOPK),x+190,y,92,30,graph);
    Place(GetDlgItem(g_hwnd,IDC_GRAPH_EDGE),x+290,y,116,30,graph);
    Place(GetDlgItem(g_hwnd,IDC_GRAPH_FROM),x+416,y,88,30,graph);
    Place(GetDlgItem(g_hwnd,IDC_GRAPH_TO),x+512,y,88,30,graph);
    Place(GetDlgItem(g_hwnd,IDC_GKE_TOKEN),x+145,252,360,29,graph);
    Place(GetDlgItem(g_hwnd,IDC_MODEL_NAME),x,249,formW/2-18,30,models);
    Place(GetDlgItem(g_hwnd,IDC_MODEL_PROTOCOL),x+formW/2+4,249,formW/2-12,30,models);
    Place(GetDlgItem(g_hwnd,IDC_MODEL_ENDPOINT),x,304,formW-20,30,models);
    Place(GetDlgItem(g_hwnd,IDC_MODEL_ID),x,359,formW/2-18,30,models);
    Place(GetDlgItem(g_hwnd,IDC_MODEL_KEY),x+formW/2+4,359,formW/2-12,30,models);
    int playgroundW=std::max(400,g_width-left-30);
    bool compact=g_height<875;
    int playY=compact?550:680, playH=compact?std::max(32,std::min(54,g_height-647)):100;
    Place(GetDlgItem(g_hwnd,IDC_MODEL_PROMPT),x,playY,playgroundW/2-18,playH,models);
    Place(GetDlgItem(g_hwnd,IDC_MODEL_OUTPUT),x+playgroundW/2+4,playY,playgroundW/2-12,playH,models);
    bool importing=(g_page==PAGE_IMPORT), settings=(g_page==PAGE_SETTINGS), projectGraph=(g_page==PAGE_PROJECT_GRAPH);
    Place(GetDlgItem(g_hwnd,IDC_IMPORT_PATH),x,300,mainW-190,31,importing);
    Place(GetDlgItem(g_hwnd,IDC_IMPORT_NOTES),x,440,mainW-20,95,importing);
    Place(GetDlgItem(g_hwnd,IDC_SETTINGS_EXPORT_DIR),x,282,std::max(180,mainW-170),31,settings);
    Place(GetDlgItem(g_hwnd,IDC_SETTINGS_AUTOSAVE),x,320,mainW-30,28,settings);
    Place(GetDlgItem(g_hwnd,IDC_SETTINGS_CONFIRM),x,360,mainW-30,28,settings);
    Place(GetDlgItem(g_hwnd,IDC_SETTINGS_WELCOME),x,400,mainW-30,28,settings);
    Place(GetDlgItem(g_hwnd,IDC_SETTINGS_STARTUP),x,466,250,30,settings);
    Place(GetDlgItem(g_hwnd,IDC_SETTINGS_GRAPH_NODES),x+290,466,180,30,settings);
    Place(GetDlgItem(g_hwnd,IDC_PROJECT_GRAPH_SEARCH),x,183,260,30,projectGraph);
    Place(GetDlgItem(g_hwnd,IDC_PROJECT_GRAPH_MIN_EDGE),x+300,183,120,30,projectGraph);
    bool manual=(g_page==PAGE_MANUAL), records=(g_page==PAGE_RECORDS);
    Place(GetDlgItem(g_hwnd,IDC_RECORD_SEARCH),x,178,360,30,records);
    int manualW=std::max(400,mainW-20);
    Place(GetDlgItem(g_hwnd,IDC_RECORD_TITLE),x,262,manualW,30,manual);
    Place(GetDlgItem(g_hwnd,IDC_RECORD_AUTHORS),x,322,manualW,30,manual);
    Place(GetDlgItem(g_hwnd,IDC_RECORD_YEAR),x,382,180,30,manual);
    Place(GetDlgItem(g_hwnd,IDC_RECORD_TYPE),x+210,382,230,30,manual);
    Place(GetDlgItem(g_hwnd,IDC_RECORD_DOI),x,442,manualW/2-12,30,manual);
    Place(GetDlgItem(g_hwnd,IDC_RECORD_URL),x+manualW/2+8,442,manualW/2-20,30,manual);
    Place(GetDlgItem(g_hwnd,IDC_RECORD_KEYWORDS),x,522,manualW,30,manual);
    int abstractBottom=g_height-128;
    Place(GetDlgItem(g_hwnd,IDC_RECORD_ABSTRACT),x,582,manualW,std::max(42,abstractBottom-582),manual);
}

static void DrawTextBox(HDC dc,const std::wstring& s,RECT r,COLORREF color,HFONT font=nullptr,UINT flags=DT_SINGLELINE|DT_VCENTER|DT_RIGHT|DT_RTLREADING) {
    SetBkMode(dc,TRANSPARENT);SetTextColor(dc,color);
    HFONT old=nullptr;if(font)old=static_cast<HFONT>(SelectObject(dc,font));
    DrawTextW(dc,s.c_str(),static_cast<int>(s.size()),&r,flags|DT_NOPREFIX);
    if(old)SelectObject(dc,old);
}
static void Fill(HDC dc,RECT r,COLORREF color) { HBRUSH b=CreateSolidBrush(color);FillRect(dc,&r,b);DeleteObject(b); }
static void Border(HDC dc,RECT r,COLORREF color) { HPEN p=CreatePen(PS_SOLID,1,color);HGDIOBJ op=SelectObject(dc,p);HGDIOBJ ob=SelectObject(dc,GetStockObject(HOLLOW_BRUSH));Rectangle(dc,r.left,r.top,r.right,r.bottom);SelectObject(dc,ob);SelectObject(dc,op);DeleteObject(p); }
static void RoundPanel(HDC dc,RECT r,COLORREF fill,COLORREF line) { HBRUSH b=CreateSolidBrush(fill);HPEN p=CreatePen(PS_SOLID,1,line);auto ob=SelectObject(dc,b);auto op=SelectObject(dc,p);RoundRect(dc,r.left,r.top,r.right,r.bottom,10,10);SelectObject(dc,ob);SelectObject(dc,op);DeleteObject(b);DeleteObject(p); }
static void DrawButton(HDC dc,RECT r,const std::wstring& text,bool primary=false,bool disabled=false) {
    COLORREF bg=disabled?RGB(25,36,47):(primary?RGB(27,91,108):RGB(18,33,48));
    COLORREF ln=primary?RGB(65,153,169):C_LINE;
    RoundPanel(dc,r,bg,ln);
    RECT t=r;t.left+=8;t.right-=8;
    DrawTextBox(dc,text,t,disabled?C_DIM:(primary?RGB(225,249,252):C_TEXT),g_fontSmall);
}
static void PanelTitle(HDC dc,RECT r,const std::wstring& title,const std::wstring& kicker=L"") {
    if(!kicker.empty()){RECT k=r;k.bottom=k.top+16;DrawTextBox(dc,kicker,k,C_DIM,g_fontSmall,DT_SINGLELINE|DT_VCENTER|DT_LEFT);}
    RECT t=r;t.top+=18;t.bottom=t.top+24;DrawTextBox(dc,title,t,C_TEXT,g_fontBold);
}
static void Bar(HDC dc,int x,int y,int w,int h,double pct,COLORREF color) {
    RECT bg{x,y,x+w,y+h};Fill(dc,bg,RGB(28,45,61));
    RECT fg{x,y,x+static_cast<int>(std::max(1.0,w*std::max(0.0,std::min(1.0,pct)))),y+h};Fill(dc,fg,color);
}
static void Kpi(HDC dc,RECT r,const std::wstring& number,const std::wstring& label,const std::wstring& sub,COLORREF accent=C_CYAN) {
    RoundPanel(dc,r,C_PANEL,C_LINE);
    RECT a{r.left+12,r.top+10,r.right-12,r.top+32};DrawTextBox(dc,label,a,C_MUTED,g_fontSmall);
    RECT b{r.left+12,r.top+34,r.right-12,r.top+66};DrawTextBox(dc,number,b,accent,g_fontTitle);
    RECT c{r.left+12,r.bottom-24,r.right-12,r.bottom-7};DrawTextBox(dc,sub,c,C_DIM,g_fontSmall);
}
static RECT MainArea() { return RECT{220,110,std::max(620,g_width-20),g_height-45}; }
static RECT GraphArea() { return RECT{242,294,std::max(620,g_width-322),g_height-83}; }

static void BuildGraphLayout() {
    g_degree.assign(GKE_NODE_COUNT,0);g_positions.assign(GKE_NODE_COUNT,{});
    for(int i=0;i<GKE_EDGE_COUNT;i++){g_degree[GKE_EDGES[i].a]++;g_degree[GKE_EDGES[i].b]++;}
    g_order.resize(GKE_NODE_COUNT);for(int i=0;i<GKE_NODE_COUNT;i++)g_order[i]=i;
    std::stable_sort(g_order.begin(),g_order.end(),[](int a,int b){
        if((g_degree[a]>0)!=(g_degree[b]>0))return g_degree[a]>0;
        if(g_degree[a]!=g_degree[b])return g_degree[a]>g_degree[b];
        return GKE_NODES[a].documents>GKE_NODES[b].documents;
    });
}
static std::vector<int> VisibleNodes() {
    std::vector<int> out;std::wstring q=GetText(IDC_GRAPH_SEARCH);
    std::transform(q.begin(),q.end(),q.begin(),towlower);
    int limit=g_graphTopK;
    for(int ix:g_order){
        if(static_cast<int>(out.size())>=limit)break;
        if(!g_showIsolated&&g_degree[ix]==0&&q.empty())continue;
        std::wstring label=U8(GKE_NODES[ix].label);std::wstring low=label;
        std::transform(low.begin(),low.end(),low.begin(),towlower);
        if(!q.empty()&&low.find(q)==std::wstring::npos)continue;
        out.push_back(ix);
    }
    if(!q.empty()&&out.size()<static_cast<size_t>(g_graphTopK)){
        std::vector<bool> has(GKE_NODE_COUNT,false);for(int i:out)has[i]=true;
        for(int i=0;i<GKE_EDGE_COUNT&&out.size()<static_cast<size_t>(g_graphTopK);i++){
            int a=GKE_EDGES[i].a,b=GKE_EDGES[i].b;
            if(has[a]&&!has[b]){out.push_back(b);has[b]=true;}
            if(has[b]&&!has[a]){out.push_back(a);has[a]=true;}
        }
    }
    return out;
}
static void EnsurePositions(RECT canvas,const std::vector<int>& visible) {
    int w=std::max(1,static_cast<int>(canvas.right-canvas.left)),h=std::max(1,static_cast<int>(canvas.bottom-canvas.top));
    int connected=0;for(int i:visible)if(g_degree[i]>0)connected++;
    int rank=0,isolated=0;
    for(int i:visible){
        if(g_degree[i]>0){
            double angle=rank*2.399963229728653;
            double radius=(0.045+0.40*sqrt(static_cast<double>(rank+1)/std::max(1,connected)));
            double skew=static_cast<double>(w)/std::max(1,h);
            g_positions[i].x=canvas.left+w*(.5+cos(angle)*radius*.96);
            g_positions[i].y=canvas.top+h*(.5+sin(angle)*radius*std::min(1.2,skew));
            rank++;
        }else{
            double angle=isolated*2.399963229728653;
            double radius=.47;
            g_positions[i].x=canvas.left+w*(.5+cos(angle)*radius);
            g_positions[i].y=canvas.top+h*(.5+sin(angle)*radius*.95);
            isolated++;
        }
    }
}
static bool NodeVisible(int id,const std::vector<int>& vis) {
    return std::find(vis.begin(),vis.end(),id)!=vis.end();
}
static void DrawGraph(HDC dc) {
    RECT area=GraphArea();RoundPanel(dc,area,RGB(7,14,22),C_LINE);
    int inset=10;RECT canvas{area.left+inset,area.top+inset,area.right-inset,area.bottom-inset};
    // subtle technical grid
    HPEN grid=CreatePen(PS_SOLID,1,RGB(15,29,42));auto old=SelectObject(dc,grid);
    for(int x=canvas.left+24;x<canvas.right;x+=32){MoveToEx(dc,x,canvas.top,nullptr);LineTo(dc,x,canvas.bottom);}
    for(int y=canvas.top+24;y<canvas.bottom;y+=32){MoveToEx(dc,canvas.left,y,nullptr);LineTo(dc,canvas.right,y);}
    SelectObject(dc,old);DeleteObject(grid);
    auto visible=VisibleNodes();
    if(visible.empty()){DrawTextBox(dc,L"مفهومی با این عبارت در گراف فعلی پیدا نشد.",canvas,C_MUTED,g_fontBold,DT_CENTER|DT_VCENTER|DT_SINGLELINE);return;}
    EnsurePositions(canvas,visible);
    std::vector<bool> shown(GKE_NODE_COUNT,false);for(int i:visible)shown[i]=true;
    int minEdge=g_minEdge;
    HPEN edgePen=CreatePen(PS_SOLID,1,RGB(32,105,125));old=SelectObject(dc,edgePen);
    for(int i=0;i<GKE_EDGE_COUNT;i++){
        const auto&e=GKE_EDGES[i];if(e.documents<minEdge||!shown[e.a]||!shown[e.b])continue;
        MoveToEx(dc,static_cast<int>(g_positions[e.a].x),static_cast<int>(g_positions[e.a].y),nullptr);
        LineTo(dc,static_cast<int>(g_positions[e.b].x),static_cast<int>(g_positions[e.b].y));
    }
    SelectObject(dc,old);DeleteObject(edgePen);
    std::vector<bool> adjacent(GKE_NODE_COUNT,false);
    for(int i=0;i<GKE_EDGE_COUNT;i++){const auto&e=GKE_EDGES[i];if(e.a==g_selectedNode)adjacent[e.b]=true;if(e.b==g_selectedNode)adjacent[e.a]=true;}
    for(int id:visible){
        int x=static_cast<int>(g_positions[id].x),y=static_cast<int>(g_positions[id].y);
        int radius=3+static_cast<int>(std::min(5.0,sqrt(std::max(1,GKE_NODES[id].documents))*.20));
        COLORREF color=(id==g_selectedNode)?RGB(238,254,255):(adjacent[id]?C_CYAN:(GKE_NODES[id].sourceCount>1?RGB(75,190,204):C_BLUE));
        HBRUSH brush=CreateSolidBrush(color);HPEN pen=CreatePen(PS_SOLID,1,id==g_selectedNode?C_CYAN:color);
        auto ob=SelectObject(dc,brush);auto op=SelectObject(dc,pen);
        if(id==g_selectedNode){HBRUSH hollow=static_cast<HBRUSH>(GetStockObject(HOLLOW_BRUSH));SelectObject(dc,hollow);Ellipse(dc,x-radius-6,y-radius-6,x+radius+7,y+radius+7);SelectObject(dc,brush);}
        Ellipse(dc,x-radius,y-radius,x+radius+1,y+radius+1);
        SelectObject(dc,ob);SelectObject(dc,op);DeleteObject(brush);DeleteObject(pen);
        if(g_showLabels&&(id==g_selectedNode||adjacent[id]||GKE_NODES[id].documents>=std::max(20,GKE_NODES[g_order.front()].documents/7))){
            std::wstring label=U8(GKE_NODES[id].label);RECT tr{x-82,y+radius+3,x+82,y+radius+20};
            DrawTextBox(dc,label,tr,id==g_selectedNode?C_TEXT:RGB(160,194,210),g_fontSmall,DT_SINGLELINE|DT_CENTER|DT_VCENTER|DT_END_ELLIPSIS);
        }
    }
    RECT legend{area.left+15,area.top+12,area.right-15,area.top+33};
    DrawTextBox(dc,L"شبکهٔ محلی · "+Number(static_cast<long long>(visible.size()))+L" گره قابل نمایش",legend,C_MUTED,g_fontSmall,DT_LEFT|DT_VCENTER|DT_SINGLELINE);
    RECT footer{area.left+14,area.bottom-25,area.right-14,area.bottom-7};
    DrawTextBox(dc,L"کلیک: انتخاب گره  |  جابه‌جایی: کشیدن با ماوس  |  روابط: هم‌وقوعی در رکورد",footer,C_DIM,g_fontSmall,DT_LEFT|DT_VCENTER|DT_SINGLELINE);
}
static int HitNode(int x,int y) {
    RECT area=GraphArea();auto visible=VisibleNodes();EnsurePositions({area.left+10,area.top+10,area.right-10,area.bottom-10},visible);
    int best=-1;double distance=1e9;
    for(int id:visible){double dx=g_positions[id].x-x,dy=g_positions[id].y-y,d=dx*dx+dy*dy;double r=18;if(d<r*r&&d<distance){best=id;distance=d;}}
    return best;
}
static void DrawInspector(HDC dc) {
    RECT r{g_width-300,111,g_width-12,g_height-47};RoundPanel(dc,r,C_SIDE,C_LINE);
    RECT head{r.left+13,r.top+12,r.right-13,r.top+48};DrawTextBox(dc,L"کاوشگر مفهوم",head,C_TEXT,g_fontBold);
    if(g_selectedNode<0||g_selectedNode>=GKE_NODE_COUNT)return;
    auto&n=GKE_NODES[g_selectedNode];
    RECT name{r.left+14,r.top+55,r.right-14,r.top+101};
    DrawTextBox(dc,U8(n.label),name,C_CYAN,g_fontBold,DT_RIGHT|DT_WORDBREAK|DT_VCENTER|DT_RTLREADING);
    Kpi(dc,{r.left+12,r.top+112,r.right-12,r.top+190},Number(n.documents),L"اسناد هم‌رخداد",L"فراوانی در پیکره");
    Kpi(dc,{r.left+12,r.top+199,r.right-12,r.top+277},Number(n.sourceCount),L"منبع پوشش‌دهنده",L"شمار منابع داده",C_BLUE);
    RECT score{r.left+17,r.top+291,r.right-17,r.top+340};
    DrawTextBox(dc,L"فراوانی: "+std::to_wstring(n.prevalence)+L"%",score,C_MUTED,g_fontSmall);
    RECT title{r.left+14,r.top+348,r.right-14,r.top+372};DrawTextBox(dc,L"ارتباط‌های نزدیک",title,C_TEXT,g_fontBold);
    int y=r.top+379,shown=0;
    std::vector<std::pair<int,int>> rel;
    for(int i=0;i<GKE_EDGE_COUNT;i++){const auto&e=GKE_EDGES[i];if(e.a==g_selectedNode)rel.push_back({e.b,e.documents});else if(e.b==g_selectedNode)rel.push_back({e.a,e.documents});}
    std::sort(rel.begin(),rel.end(),[](auto a,auto b){return a.second>b.second;});
    for(auto z:rel){if(shown++>=9)break;RECT row{r.left+14,y,r.right-14,y+26};Fill(dc,row,RGB(15,29,42));DrawTextBox(dc,U8(GKE_NODES[z.first].label),{row.left+5,row.top+3,row.right-56,row.bottom-3},C_MUTED,g_fontSmall);DrawTextBox(dc,Number(z.second),{row.right-54,row.top+3,row.right-5,row.bottom-3},C_CYAN,g_fontSmall,DT_LEFT|DT_VCENTER);y+=30;}
    RECT note{r.left+14,r.bottom-90,r.right-14,r.bottom-12};
    DrawTextBox(dc,L"تفسیر: ارتباط‌ها هم‌وقوعی فراداده‌ای هستند؛ نه رابطهٔ علّی، نه اثبات نظریه و نه اثرگذاری تاریخی.",note,C_AMBER,g_fontSmall,DT_RIGHT|DT_WORDBREAK|DT_RTLREADING);
}

static void DrawGraphPage(HDC dc) {
    int x=238, w=g_width-552;
    RECT title{x,112,x+w,139};DrawTextBox(dc,L"گراف دانش",title,C_TEXT,g_fontTitle);
    RECT sub{x,139,x+w,163};DrawTextBox(dc,L"کاوش ساختار مفاهیم و هم‌وقوعی آن‌ها در اسناد موجود",sub,C_MUTED,g_fontSmall);
    DrawButton(dc,{x+w-128,212,x+w,248},L"راهنمای صفحه",false);
    DrawButton(dc,{x+std::max(0,w-300),212,x+std::max(0,w-165),248},L"نمایش / پنهان گره بی‌پیوند",false);
    DrawButton(dc,{x+std::max(0,w-465),212,x+std::max(0,w-310),248},L"تحلیل ابری",true);
    RECT tokenLabel{x,252,x+135,280};DrawTextBox(dc,L"توکن درگاه GKE",tokenLabel,C_MUTED,g_fontSmall);
    RECT info{x+520,252,x+w,280};DrawTextBox(dc,L"توکن با DPAPI در حساب فعلی Windows رمزنگاری می‌شود.",info,C_DIM,g_fontSmall,DT_LEFT|DT_VCENTER);
    DrawGraph(dc);DrawInspector(dc);
}
static void DrawHistoryPage(HDC dc) {
    int x=240,w=g_width-264;RECT title{x,112,x+w,142};DrawTextBox(dc,L"اطلس تاریخی دانش",title,C_TEXT,g_fontTitle);
    RECT sub{x,142,x+w,163};DrawTextBox(dc,L"نمای چندبعدی ثبت‌های تاریخی، دسته‌ها، مناطق و توزیع زمانی",sub,C_MUTED,g_fontSmall);
    int gap=10,kw=(w-gap*3)/4,ky=176,kh=76;
    Kpi(dc,{x,ky,x+kw,ky+kh},Number(GKE_HISTORY_RECORDS),L"رکورد تاریخی",L"DRH / SCCSR + UNESCO");
    Kpi(dc,{x+kw+gap,ky,x+2*kw+gap,ky+kh},Number(GKE_DATED_INTERVALS),L"بازهٔ تاریخ‌دار",L"دامنهٔ گزارش‌شده");
    Kpi(dc,{x+2*(kw+gap),ky,x+3*kw+2*gap,ky+kh},Number(GKE_DATED_EVENTS),L"رویداد ثبت",L"رویدادهای کتیبه‌ای",C_AMBER);
    Kpi(dc,{x+3*(kw+gap),ky,x+w,ky+kh},Number(GKE_UNDATED_PARTIAL),L"نامعین / ناقص",L"فرادهی ناقص",C_VIOLET);
    int y2=ky+kh+12, ph=std::max(145,std::min(220,(g_height-60-y2-48)/2)), cw=(w-gap*2)/3;
    RECT p1{x,y2,x+cw,y2+ph},p2{x+cw+gap,y2,x+2*cw+gap,y2+ph},p3{x+2*(cw+gap),y2+2*cw+gap,y2+3*cw+2*gap,y2+ph};
    // fix third column coordinates
    p3={x+2*(cw+gap),y2,x+w,y2+ph};
    RoundPanel(dc,p1,C_PANEL,C_LINE);RoundPanel(dc,p2,C_PANEL,C_LINE);RoundPanel(dc,p3,C_PANEL,C_LINE);
    DrawTextBox(dc,L"جزئیات ثبت تاریخی",{p1.left+142,p1.top+8,p1.right-12,p1.top+28},C_TEXT,g_fontBold);
    DrawTextBox(dc,L"RECORD INSPECTOR",{p1.left+142,p1.top+29,p1.right-12,p1.top+45},C_DIM,g_fontSmall,DT_LEFT|DT_VCENTER);
    DrawButton(dc,{p1.left+12,p1.top+17,p1.left+68,p1.top+43},L"قبلی",false);
    DrawButton(dc,{p1.left+74,p1.top+17,p1.left+130,p1.top+43},L"بعدی",false);
    const auto&hr=GKE_HISTORY[std::max(0,std::min(GKE_HISTORY_COUNT-1,g_selectedHistory))];
    DrawTextBox(dc,Number(g_selectedHistory+1)+L" / "+Number(GKE_HISTORY_COUNT),{p1.right-98,p1.top+31,p1.right-12,p1.top+47},C_DIM,g_fontSmall,DT_LEFT|DT_VCENTER);
    DrawTextBox(dc,U8(hr.name),{p1.left+13,p1.top+58,p1.right-13,p1.top+98},C_CYAN,g_fontBold,DT_RIGHT|DT_WORDBREAK|DT_RTLREADING);
    DrawTextBox(dc,SignedYear(hr.startYear)+L"  تا  "+SignedYear(hr.endYear),{p1.left+13,p1.top+104,p1.right-13,p1.top+130},C_TEXT,g_fontSmall);
    DrawTextBox(dc,U8(hr.region),{p1.left+13,p1.top+134,p1.right-13,p1.top+157},C_MUTED,g_fontSmall);
    DrawTextBox(dc,U8(hr.dateBasis),{p1.left+13,p1.top+160,p1.right-13,p1.bottom-12},C_DIM,g_fontSmall,DT_RIGHT|DT_WORDBREAK|DT_RTLREADING);
    PanelTitle(dc,{p2.left+12,p2.top+8,p2.right-12,p2.top+52},L"ترکیب دسته‌ها",L"CATEGORY DISTRIBUTION");
    long long total=GKE_HISTORY_RECORDS;
    std::vector<std::pair<std::wstring,long long>> cats{{L"دین و جنبش‌های دینی",GKE_RELIGION_RECORDS},{L"میراث فرهنگی",GKE_CULTURE_RECORDS},{L"فلسفه",GKE_PHILOSOPHY_RECORDS}};
    int cy=p2.top+65,catStep=std::max(31,std::min(48,(ph-82)/3));
    for(auto z:cats){DrawTextBox(dc,z.first,{p2.left+14,cy,p2.right-85,cy+17},C_MUTED,g_fontSmall);DrawTextBox(dc,Number(z.second),{p2.right-78,cy,p2.right-14,cy+17},C_TEXT,g_fontSmall,DT_LEFT|DT_VCENTER);Bar(dc,p2.left+14,cy+19,p2.right-p2.left-28,6,static_cast<double>(z.second)/total,C_CYAN);cy+=catStep;}
    DrawTextBox(dc,L"شمار دسته‌ها ممکن است هم‌پوشانی داشته باشد.",{p2.left+12,p2.bottom-25,p2.right-12,p2.bottom-8},C_DIM,g_fontSmall);
    PanelTitle(dc,{p3.left+12,p3.top+8,p3.right-12,p3.top+52},L"خانوادهٔ اسناد",L"DOCUMENT FAMILIES");
    cy=p3.top+61;int famStep=std::max(23,std::min(29,(ph-70)/5));int famLimit=std::min(5,std::max(2,(ph-65)/famStep));
    for(int i=0;i<GKE_FAMILIES_COUNT&&i<famLimit;i++){auto&z=GKE_FAMILIES[i];DrawTextBox(dc,U8(z.label),{p3.left+12,cy,p3.right-74,cy+15},C_MUTED,g_fontSmall);DrawTextBox(dc,Number(z.count),{p3.right-70,cy,p3.right-12,cy+15},C_TEXT,g_fontSmall,DT_LEFT|DT_VCENTER);Bar(dc,p3.left+12,cy+17,p3.right-p3.left-24,4,static_cast<double>(z.count)/GKE_CANONICAL_WORKS,C_BLUE);cy+=famStep;}
    int y3=y2+ph+gap;int p2h=ph;
    RECT q1{x,y3,x+cw,y3+p2h},q2{x+cw+gap,y3,x+2*cw+gap,y3+p2h},q3{x+2*(cw+gap),y3,x+w,y3+p2h};
    RoundPanel(dc,q1,C_PANEL,C_LINE);RoundPanel(dc,q2,C_PANEL,C_LINE);RoundPanel(dc,q3,C_PANEL,C_LINE);
    PanelTitle(dc,{q1.left+12,q1.top+8,q1.right-12,q1.top+50},L"برچسب‌های موضوعی",L"TAXONOMY TAGS");
    cy=q1.top+59;int tagStep=std::max(17,std::min(21,(ph-65)/7));int tagLimit=std::min(7,std::max(4,(ph-58)/tagStep));for(int i=0;i<GKE_TAGS_COUNT&&i<tagLimit;i++){DrawTextBox(dc,U8(GKE_TAGS[i].label),{q1.left+12,cy,q1.right-60,cy+15},C_MUTED,g_fontSmall);DrawTextBox(dc,Number(GKE_TAGS[i].count),{q1.right-57,cy,q1.right-12,cy+15},C_TEXT,g_fontSmall,DT_LEFT|DT_VCENTER);cy+=tagStep;}
    PanelTitle(dc,{q2.left+12,q2.top+8,q2.right-12,q2.top+50},L"پوشش منطقه‌ای",L"REGIONAL COVERAGE");
    cy=q2.top+59;long long maxreg=GKE_REGIONS[0].count;int regStep=std::max(18,std::min(25,(ph-65)/6));int regLimit=std::min(6,std::max(4,(ph-58)/regStep));for(int i=0;i<GKE_REGIONS_COUNT&&i<regLimit;i++){DrawTextBox(dc,U8(GKE_REGIONS[i].label),{q2.left+12,cy,q2.right-70,cy+14},C_MUTED,g_fontSmall);DrawTextBox(dc,Number(GKE_REGIONS[i].count),{q2.right-65,cy,q2.right-12,cy+14},C_TEXT,g_fontSmall,DT_LEFT|DT_VCENTER);Bar(dc,q2.left+12,cy+15,q2.right-q2.left-24,3,static_cast<double>(GKE_REGIONS[i].count)/std::max<long long>(1,maxreg),C_GREEN);cy+=regStep;}
    PanelTitle(dc,{q3.left+12,q3.top+8,q3.right-12,q3.top+50},L"تراکم زمانی",L"TIME DISTRIBUTION");
    int chartL=q3.left+16,chartR=q3.right-14,chartT=q3.top+63,chartB=q3.bottom-34;int bw=std::max(2,(chartR-chartL)/GKE_DENSITY_COUNT-2);
    int maxI=1,maxE=1;for(int i=0;i<GKE_DENSITY_COUNT;i++){maxI=std::max(maxI,GKE_DENSITY[i].intervals);maxE=std::max(maxE,GKE_DENSITY[i].events);}
    for(int i=0;i<GKE_DENSITY_COUNT;i++){int xx=chartL+i*(chartR-chartL)/GKE_DENSITY_COUNT;int hi=(chartB-chartT-10)*GKE_DENSITY[i].intervals/maxI;int he=(chartB-chartT-10)*GKE_DENSITY[i].events/maxE;RECT a{xx,chartB-hi,xx+bw,chartB};Fill(dc,a,RGB(57,147,170));if(he>0){RECT b{xx,chartB-he,xx+bw,chartB};Fill(dc,b,C_AMBER);}}
    DrawTextBox(dc,L"۹۷۰۰ ق.م.   ·   ۱ م.   ·   ۲۰۰۰ م.",{q3.left+12,q3.bottom-25,q3.right-12,q3.bottom-8},C_DIM,g_fontSmall,DT_LEFT|DT_VCENTER);
    RECT note{x,y3+p2h+5,x+w,y3+p2h+32};DrawTextBox(dc,L"تاریخ‌های ثبت‌شده لزوماً تاریخ پیدایش یا استمرار یک سنت نیستند؛ مبنای تاریخ هر رکورد باید جداگانه بررسی شود.",note,C_AMBER,g_fontSmall,DT_RIGHT|DT_WORDBREAK|DT_RTLREADING);
}
static void DrawSourcesPage(HDC dc) {
    int x=240,w=g_width-264;DrawTextBox(dc,L"پوشش منابع و کیفیت داده",{x,112,x+w,144},C_TEXT,g_fontTitle);
    DrawTextBox(dc,L"منشأ، نوع، زبان و محدودیت هر مجموعه را به‌صورت مستقل بررسی کنید.",{x,144,x+w,165},C_MUTED,g_fontSmall);
    int gap=10,kw=(w-gap*3)/4,y=178;
    Kpi(dc,{x,y,x+kw,y+78},Number(GKE_CANONICAL_WORKS),L"اثر یکتا در پیکره",L"پس از قواعد ادغام");
    Kpi(dc,{x+kw+gap,y,x+2*kw+gap,y+78},Number(GKE_SOURCES_COUNT),L"منبع داده",L"در گزارش پوشش");
    Kpi(dc,{x+2*(kw+gap),y,x+3*kw+2*gap,y+78},Number(GKE_DATED_METADATA_RECORDS),L"دارای فرادادهٔ تاریخ",L"نه لزوماً تاریخ تألیف",C_BLUE);
    Kpi(dc,{x+3*(kw+gap),y,x+w,y+78},Number(GKE_LANGUAGES_COUNT),L"زبان‌های پرتکرار",L"از فرادادهٔ منبع",C_VIOLET);
    int py=y+90,half=(w-gap)/2,panelH=std::max(285,std::min(350,g_height-py-112));RECT a{x,py,x+half,py+panelH},b{x+half+gap,py,x+w,py+panelH};RoundPanel(dc,a,C_PANEL,C_LINE);RoundPanel(dc,b,C_PANEL,C_LINE);
    PanelTitle(dc,{a.left+14,a.top+10,a.right-12,a.top+50},L"منابع واردشده",L"CONNECTED DATA SOURCES");
    int yy=a.top+60;long long mx=GKE_SOURCES[0].count;int sourceStep=std::max(21,std::min(28,(panelH-67)/GKE_SOURCES_COUNT));
    for(int i=0;i<GKE_SOURCES_COUNT;i++){auto&z=GKE_SOURCES[i];DrawTextBox(dc,U8(z.label),{a.left+14,yy,a.right-90,yy+16},C_MUTED,g_fontSmall);DrawTextBox(dc,Number(z.count),{a.right-82,yy,a.right-14,yy+16},C_TEXT,g_fontSmall,DT_LEFT|DT_VCENTER);Bar(dc,a.left+14,yy+17,a.right-a.left-28,4,static_cast<double>(z.count)/std::max<long long>(1,mx),C_CYAN);yy+=sourceStep;}
    PanelTitle(dc,{b.left+14,b.top+10,b.right-12,b.top+50},L"زبان‌های پرتکرار",L"LANGUAGE METADATA");
    yy=b.top+60;int languageStep=std::max(16,std::min(19,(panelH-67)/12));int languageLimit=std::min(15,std::max(10,(panelH-63)/languageStep));for(int i=0;i<GKE_LANGUAGES_COUNT&&i<languageLimit;i++){auto&z=GKE_LANGUAGES[i];DrawTextBox(dc,U8(z.label),{b.left+14,yy,b.right-100,yy+15},C_MUTED,g_fontSmall,DT_LEFT|DT_VCENTER);DrawTextBox(dc,Number(z.count),{b.right-90,yy,b.right-14,yy+15},C_TEXT,g_fontSmall,DT_LEFT|DT_VCENTER);Bar(dc,b.left+14,yy+16,b.right-b.left-28,3,static_cast<double>(z.count)/GKE_LANGUAGES[0].count,C_BLUE);yy+=languageStep;}
    RECT note{x,py+panelH+5,x+w,py+panelH+35};DrawTextBox(dc,L"تعداد رکورد، کیفیت، جامعیت یا نمایندگی جغرافیایی را اثبات نمی‌کند. چند منبع ممکن است رکوردهای هم‌پوشان داشته باشند.",note,C_AMBER,g_fontSmall,DT_RIGHT|DT_WORDBREAK|DT_RTLREADING);
}
static void DrawEvidencePage(HDC dc) {
    int x=240,w=g_width-264;DrawTextBox(dc,L"کارگاه ارزیابی شواهد",{x,112,x+w,144},C_TEXT,g_fontTitle);
    DrawTextBox(dc,L"وضعیت فعلی صف؛ نامزدهای استخراج‌شده هنوز اعتبارسنجی نشده‌اند.",{x,144,x+w,165},C_MUTED,g_fontSmall);
    int gap=10,kw=(w-gap*3)/4,y=180;
    Kpi(dc,{x,y,x+kw,y+90},Number(GKE_EVIDENCE_DOCUMENTS),L"سند بررسی‌شده",L"در snapshot فعلی");
    Kpi(dc,{x+kw+gap,y,x+2*kw+gap,y+90},Number(GKE_CLAIM_CANDIDATES),L"نامزد جمله / ادعا",L"نیازمند بازبینی انسانی",C_AMBER);
    Kpi(dc,{x+2*(kw+gap),y,x+3*kw+2*gap,y+90},L"انجام نشده",L"ارزیابی کیفیت",L"خطر سوگیری",C_VIOLET);
    Kpi(dc,{x+3*(kw+gap),y,x+w,y+90},L"غیرفعال",L"قطبیت شواهد",L"حمایت / مخالفت",C_RED);
    int yy=y+105,half=(w-gap)/2;RECT a{x,yy,x+half,yy+300},b{x+half+gap,yy,x+w,yy+300};RoundPanel(dc,a,C_PANEL,C_LINE);RoundPanel(dc,b,C_PANEL,C_LINE);
    PanelTitle(dc,{a.left+14,a.top+12,a.right-12,a.top+52},L"صف بررسی",L"REVIEW QUEUE");
    DrawTextBox(dc,L"۲۸۷ جملهٔ استخراج‌شده از چکیده‌ها",{a.left+16,a.top+70,a.right-16,a.top+100},C_AMBER,g_fontBold);
    Bar(dc,a.left+16,a.top+115,a.right-a.left-32,13,1.0,C_AMBER);
    DrawTextBox(dc,L"وضعیت همهٔ ردیف‌ها: نامزد بررسی / بازبینی نشده",{a.left+16,a.top+145,a.right-16,a.top+185},C_MUTED,g_fontSmall,DT_RIGHT|DT_WORDBREAK|DT_RTLREADING);
    DrawTextBox(dc,L"پیونددهی خودکار ادعاها: غیرفعال",{a.left+16,a.top+195,a.right-16,a.top+220},C_DIM,g_fontSmall);
    DrawTextBox(dc,L"تشخیص خودکار قطبیت شواهد: غیرفعال",{a.left+16,a.top+225,a.right-16,a.top+250},C_DIM,g_fontSmall);
    PanelTitle(dc,{b.left+14,b.top+12,b.right-12,b.top+52},L"قواعد اعتبارسنجی",L"VALIDATION RULES");
    const wchar_t* rules[]={L"جملهٔ استخراج‌شده لزوماً ادعای علمی کامل یا مستقل نیست.",L"متن و بخش دقیق منبع اولیه باید به هر ادعا پیوند بخورد.",L"نوع مطالعه، روش، محدودیت‌ها و خطر سوگیری باید بررسی شود.",L"شواهد حمایت‌کننده، مخالف و خنثی باید از هم تفکیک شوند.",L"مرور و مطالعهٔ اولیه نباید به‌عنوان شواهد مستقل دوباره‌شماری شوند."};
    int ry=b.top+68;for(auto t:rules){RECT rr{b.left+16,ry,b.right-16,ry+37};DrawTextBox(dc,std::wstring(L"•  ")+t,rr,C_MUTED,g_fontSmall,DT_RIGHT|DT_WORDBREAK|DT_RTLREADING);ry+=43;}
}
static void DrawModelsPage(HDC dc) {
    int x=240,w=g_width-264;DrawTextBox(dc,L"اتصال مدل‌های هوش مصنوعی",{x,112,x+w,145},C_TEXT,g_fontTitle);
    DrawTextBox(dc,L"مدل‌های دلخواه را با endpoint، شناسه و کلید اختصاصی اضافه و در همین برنامه آزمایش کنید.",{x,145,x+w,166},C_MUTED,g_fontSmall);
    int half=(w-14)/2;
    bool compact=g_height<875;int panelBottom=compact?450:565;int playgroundTop=panelBottom+12;int playgroundBottom=g_height-50;
    RECT form{x,178,x+half,panelBottom},list{x+half+14,178,x+w,panelBottom};
    RoundPanel(dc,form,C_PANEL,C_LINE);RoundPanel(dc,list,C_PANEL,C_LINE);
    PanelTitle(dc,{form.left+14,form.top+10,form.right-14,form.top+52},L"تعریف اتصال",L"MODEL PROVIDER CONFIGURATION");
    PanelTitle(dc,{list.left+14,list.top+10,list.right-14,list.top+52},L"مدل‌های ذخیره‌شده",L"ENCRYPTED MODEL REGISTRY");
    int modelHalf=(form.right-form.left)/2;
    DrawTextBox(dc,L"نام اتصال",{form.left+14,form.top+54,form.left+modelHalf-8,form.top+72},C_MUTED,g_fontSmall);
    DrawTextBox(dc,L"پروتکل API",{form.left+modelHalf+7,form.top+54,form.right-14,form.top+72},C_MUTED,g_fontSmall);
    DrawTextBox(dc,L"نشانی کامل API (HTTPS یا localhost)",{form.left+14,form.top+109,form.right-14,form.top+127},C_MUTED,g_fontSmall);
    DrawTextBox(dc,L"شناسهٔ مدل",{form.left+14,form.top+164,form.left+(form.right-form.left)/2-8,form.top+182},C_MUTED,g_fontSmall);
    DrawTextBox(dc,L"کلید API",{form.left+(form.right-form.left)/2+7,form.top+164,form.right-14,form.top+182},C_MUTED,g_fontSmall);
    int actionTop=form.top+220;
    DrawButton(dc,{form.left+14,actionTop,form.left+145,actionTop+36},L"ذخیرهٔ مدل",true);
    DrawButton(dc,{form.left+153,actionTop,form.left+286,actionTop+36},L"آزمایش اتصال",false);
    DrawButton(dc,{form.left+294,actionTop,form.left+405,actionTop+36},L"اتصال جدید",false);
    if(!compact)DrawTextBox(dc,L"کلیدها با DPAPI در حساب فعلی Windows رمزنگاری می‌شوند.",{form.left+14,form.bottom-31,form.right-14,form.bottom-12},C_GREEN,g_fontSmall);
    DrawTextBox(dc,L"برای انتخاب یک اتصال، روی کارت آن کلیک کنید.",{list.left+14,list.top+55,list.right-14,list.top+79},C_DIM,g_fontSmall);
    DrawButton(dc,{list.left+14,list.bottom-49,list.left+180,list.bottom-14},L"حذف اتصال انتخاب‌شده",false);
    int y=list.top+86,cardH=compact?35:48,cardStep=compact?40:55;
    int cardLimit=std::max(1,(panelBottom-y-55)/cardStep);
    for(size_t i=0;i<g_config.models.size()&&i<static_cast<size_t>(cardLimit);i++){
        RECT card{list.left+13,y,list.right-13,y+cardH};RoundPanel(dc,card,static_cast<int>(i)==g_selectedModel?C_PANEL3:RGB(11,22,33),static_cast<int>(i)==g_selectedModel?C_CYAN:C_LINE);
        DrawTextBox(dc,g_config.models[i].name,{card.left+10,card.top+2,card.right-10,card.top+cardH/2},C_TEXT,g_fontBold);
        DrawTextBox(dc,ProtocolName(g_config.models[i].protocol)+L"  ·  "+g_config.models[i].model,{card.left+10,card.top+cardH/2,card.right-10,card.bottom-2},C_MUTED,g_fontSmall,DT_LEFT|DT_VCENTER);
        y+=cardStep;
    }
    if(g_config.models.empty())DrawTextBox(dc,L"هنوز اتصالی ثبت نشده است.",{list.left+18,list.top+105,list.right-18,list.top+145},C_MUTED,g_fontSmall);
    RECT playground{x,playgroundTop,x+w,playgroundBottom};RoundPanel(dc,playground,C_PANEL,C_LINE);
    PanelTitle(dc,{playground.left+14,playground.top+7,playground.right-14,playground.top+45},L"محیط آزمایش مدل",L"MODEL PLAYGROUND");
    DrawTextBox(dc,L"پرسش پژوهشی",{playground.left+14,playground.top+46,playground.left+(playground.right-playground.left)/2-8,playground.top+64},C_MUTED,g_fontSmall);
    DrawTextBox(dc,L"پاسخ مدل",{playground.left+(playground.right-playground.left)/2+7,playground.top+46,playground.right-14,playground.top+64},C_MUTED,g_fontSmall);
    DrawButton(dc,{playground.left+14,playground.bottom-42,playground.left+180,playground.bottom-8},L"ارسال به مدل فعال",true);
    DrawTextBox(dc,L"راهنمای این صفحه از دکمهٔ «آموزش این صفحه» در نوار بالا در دسترس است.",{playground.left+195,playground.bottom-38,playground.right-14,playground.bottom-10},C_DIM,g_fontSmall);
}
static void DrawHomePage(HDC dc) {
    int x=240,w=g_width-264;
    DrawTextBox(dc,L"به GKE خوش آمدید",{x,112,x+w,146},C_TEXT,g_fontTitle);
    DrawTextBox(dc,L"محیط پژوهش برای ورود داده، کشف ارتباط‌ها و مستندسازی شواهد.",{x,148,x+w,173},C_MUTED,g_fontSmall);
    int gap=12,cardW=(w-gap*2)/3,y=190;
    RECT a{x,y,x+cardW,y+134},b{x+cardW+gap,y,x+2*cardW+gap,y+134},c{x+2*(cardW+gap),y,x+w,y+134};
    RoundPanel(dc,a,C_PANEL,C_LINE);RoundPanel(dc,b,C_PANEL,C_LINE);RoundPanel(dc,c,C_PANEL,C_LINE);
    DrawTextBox(dc,L"۱  ·  ورود اطلاعات",{a.left+16,a.top+14,a.right-16,a.top+40},C_CYAN,g_fontBold);
    DrawTextBox(dc,L"فایل‌های CSV، TSV، JSON، RIS، BibTeX، JSONL یا TXT را وارد کنید؛ یا یک منبع را دستی ثبت کنید.",{a.left+16,a.top+49,a.right-16,a.top+105},C_MUTED,g_fontSmall,DT_RIGHT|DT_WORDBREAK|DT_RTLREADING);
    DrawButton(dc,{a.left+16,a.bottom-37,a.left+160,a.bottom-10},L"انتخاب فایل",true);
    DrawTextBox(dc,L"۲  ·  کاوش دانش",{b.left+16,b.top+14,b.right-16,b.top+40},C_BLUE,g_fontBold);
    DrawTextBox(dc,L"گراف مفاهیم، روابط هم‌وقوعی، تاریخ، منابع و جزئیات رکوردها را بررسی کنید.",{b.left+16,b.top+49,b.right-16,b.top+105},C_MUTED,g_fontSmall,DT_RIGHT|DT_WORDBREAK|DT_RTLREADING);
    DrawButton(dc,{b.left+16,b.bottom-37,b.left+160,b.bottom-10},L"بازکردن گراف",false);
    DrawTextBox(dc,L"۳  ·  خروجی پژوهش",{c.left+16,c.top+14,c.right-16,c.top+40},C_AMBER,g_fontBold);
    DrawTextBox(dc,L"نتایج را در فرمت‌های متداول برای Excel، Zotero، LaTeX و ابزارهای دیگر صادر کنید.",{c.left+16,c.top+49,c.right-16,c.top+105},C_MUTED,g_fontSmall,DT_RIGHT|DT_WORDBREAK|DT_RTLREADING);
    DrawButton(dc,{c.left+16,c.bottom-37,c.left+160,c.bottom-10},L"خروجی گرفتن",false);
    RECT kpiY{ x, y+148, x+w, y+230 };
    int kw=(w-gap*3)/4;
    Kpi(dc,{x,kpiY.top,x+kw,kpiY.bottom},Number(g_importedRecords.size()),L"رکورد واردشده",L"در پروژهٔ جاری",C_CYAN);
    Kpi(dc,{x+kw+gap,kpiY.top,x+2*kw+gap,kpiY.bottom},Number(GKE_NODE_COUNT),L"مفهوم گراف",L"در بستهٔ دادهٔ فعلی",C_BLUE);
    Kpi(dc,{x+2*(kw+gap),kpiY.top,x+3*kw+2*gap,kpiY.bottom},Number(GKE_HISTORY_RECORDS),L"رکورد تاریخی",L"در اطلس فعلی",C_AMBER);
    Kpi(dc,{x+3*(kw+gap),kpiY.top,x+w,kpiY.bottom},Number(GKE_SOURCES_COUNT),L"منبع داده",L"در گزارش پوشش",C_VIOLET);
    int bottom=kpiY.bottom+14;
    RECT left{x,bottom,x+static_cast<int>(w*.58),g_height-67};
    RECT right{left.right+gap,bottom,x+w,g_height-67};
    RoundPanel(dc,left,C_PANEL,C_LINE);RoundPanel(dc,right,C_PANEL,C_LINE);
    PanelTitle(dc,{left.left+15,left.top+12,left.right-15,left.top+52},L"مسیر پیشنهادی برای شروع",L"FIRST-TIME WORKFLOW");
    const wchar_t* steps[]={L"۱. یک پروژهٔ تازه بسازید یا فایل پروژهٔ قبلی را باز کنید.",L"۲. داده‌های کتاب‌شناختی را وارد کنید؛ رکوردهای تکراری گزارش می‌شوند.",L"۳. گراف و اطلس را بررسی کنید و محدودیت هر منبع را بخوانید.",L"۴. پروژه را ذخیره کنید و خروجی مناسب مقصدتان بگیرید."};
    int sy=left.top+72;for(auto t:steps){DrawTextBox(dc,t,{left.left+18,sy,left.right-18,sy+31},C_MUTED,g_fontSmall,DT_RIGHT|DT_WORDBREAK|DT_RTLREADING);sy+=43;}
    PanelTitle(dc,{right.left+14,right.top+12,right.right-14,right.top+52},L"پروژهٔ جاری",L"WORKSPACE STATUS");
    std::wstring proj=g_currentProject.empty()?L"پروژه هنوز به فایل ذخیره‌شده متصل نیست.":g_currentProject;
    bool compact=right.bottom-right.top<240;
    if(compact){
        DrawTextBox(dc,proj,{right.left+15,right.top+56,right.right-15,right.top+92},C_TEXT,g_fontSmall,DT_RIGHT|DT_WORDBREAK|DT_RTLREADING);
        DrawTextBox(dc,g_projectDirty?L"● تغییرات ذخیره‌نشده":L"● همهٔ تغییرات ذخیره شده‌اند",{right.left+15,right.top+94,right.right-15,right.top+116},g_projectDirty?C_AMBER:C_GREEN,g_fontSmall);
    }else{
        DrawTextBox(dc,proj,{right.left+15,right.top+66,right.right-15,right.top+110},C_TEXT,g_fontSmall,DT_RIGHT|DT_WORDBREAK|DT_RTLREADING);
        DrawTextBox(dc,g_projectDirty?L"● تغییرات ذخیره‌نشده":L"● همهٔ تغییرات ذخیره شده‌اند",{right.left+15,right.top+118,right.right-15,right.top+143},g_projectDirty?C_AMBER:C_GREEN,g_fontSmall);
    }
    int actionTop=right.bottom-(compact?48:76);
    DrawButton(dc,{right.left+14,actionTop,right.left+150,actionTop+35},L"پروژهٔ جدید",true);
    DrawButton(dc,{right.left+160,actionTop,right.left+296,actionTop+35},L"بازکردن پروژه",false);
    if(!compact)DrawTextBox(dc,L"راهنما و تنظیمات از نوار بالای برنامه در دسترس است.",{right.left+14,right.bottom-34,right.right-14,right.bottom-13},C_DIM,g_fontSmall);
}
static void DrawImportPage(HDC dc) {
    int x=240,w=g_width-264;
    DrawTextBox(dc,L"ورود اطلاعات",{x,112,x+w,145},C_TEXT,g_fontTitle);
    DrawTextBox(dc,L"داده‌های پژوهشی خود را وارد کنید؛ GKE قبل از افزودن، رکوردهای بدون عنوان و تکراری را بررسی می‌کند.",{x,145,x+w,168},C_MUTED,g_fontSmall);
    RECT a{x,184,x+w,360};RoundPanel(dc,a,C_PANEL,C_LINE);
    PanelTitle(dc,{a.left+15,a.top+10,a.right-15,a.top+52},L"فایل دادهٔ ورودی",L"IMPORT SOURCE");
    DrawTextBox(dc,L"فرمت‌های پشتیبانی‌شده",{a.left+16,a.top+58,a.right-16,a.top+82},C_MUTED,g_fontSmall);
    DrawTextBox(dc,L"CSV / TSV  ·  JSON / JSONL  ·  RIS  ·  BibTeX  ·  TXT",{a.left+16,a.top+84,a.right-16,a.top+108},C_CYAN,g_fontBold,DT_LEFT|DT_VCENTER);
    DrawTextBox(dc,L"حداکثر اندازهٔ فایل: ۲۰۰ مگابایت. فایل‌های متنی باید UTF-8، UTF-16 یا ANSI باشند.",{a.left+16,a.top+111,a.right-16,a.top+135},C_DIM,g_fontSmall);
    DrawButton(dc,{a.right-164,a.top+145,a.right-18,a.top+183},L"انتخاب فایل…",true);
    DrawButton(dc,{a.right-330,a.top+145,a.right-180,a.top+183},L"قالب CSV نمونه",false);
    RECT b{x,375,x+w, g_height-68};RoundPanel(dc,b,C_PANEL,C_LINE);
    PanelTitle(dc,{b.left+15,b.top+10,b.right-15,b.top+50},L"نتیجهٔ ورود و پیش‌نمایش",L"IMPORT REPORT");
    DrawButton(dc,{b.left+16,b.bottom-46,b.left+162,b.bottom-11},L"واردکردن فایل",true);
    DrawButton(dc,{b.left+174,b.bottom-46,b.left+300,b.bottom-11},L"پاک‌کردن مسیر",false);
    DrawButton(dc,{b.left+314,b.bottom-46,b.left+462,b.bottom-11},L"ثبت دستی منبع",false);
    DrawTextBox(dc,L"قالب CSV را می‌توانید با Excel یا ابزارهای مشابه باز کنید.",{b.left+476,b.bottom-42,b.right-16,b.bottom-13},C_DIM,g_fontSmall);
}
static void DrawManualEntryPage(HDC dc) {
    int x=240,w=g_width-264;RECT panel{x,184,x+w,g_height-68};RoundPanel(dc,panel,C_PANEL,C_LINE);
    DrawTextBox(dc,L"ثبت دستی منبع",{x,112,x+w,145},C_TEXT,g_fontTitle);
    DrawTextBox(dc,L"یک رکورد کتاب‌شناختی یا تاریخی را بدون ساخت فایل ورودی به پروژه اضافه کنید.",{x,145,x+w,168},C_MUTED,g_fontSmall);
    PanelTitle(dc,{panel.left+15,panel.top+10,panel.right-15,panel.top+52},L"اطلاعات منبع",L"MANUAL RECORD ENTRY");
    DrawTextBox(dc,L"عنوان منبع  ·  الزامی",{panel.left+16,panel.top+54,panel.right-16,panel.top+74},C_CYAN,g_fontSmall);
    DrawTextBox(dc,L"نویسنده / پدیدآورنده",{panel.left+16,panel.top+114,panel.right-16,panel.top+134},C_MUTED,g_fontSmall);
    DrawTextBox(dc,L"سال انتشار / تاریخ",{panel.left+16,panel.top+174,panel.left+195,panel.top+194},C_MUTED,g_fontSmall);
    DrawTextBox(dc,L"نوع منبع",{panel.left+225,panel.top+174,panel.left+430,panel.top+194},C_MUTED,g_fontSmall);
    DrawTextBox(dc,L"DOI یا شناسهٔ پایدار",{panel.left+16,panel.top+234,panel.left+(panel.right-panel.left)/2-8,panel.top+254},C_MUTED,g_fontSmall);
    DrawTextBox(dc,L"URL / پیوند منبع",{panel.left+(panel.right-panel.left)/2+8,panel.top+234,panel.right-16,panel.top+254},C_MUTED,g_fontSmall);
    DrawTextBox(dc,L"کلیدواژه‌ها / موضوعات (با ; از هم جدا کنید)",{panel.left+16,panel.top+294,panel.right-16,panel.top+314},C_MUTED,g_fontSmall);
    DrawTextBox(dc,L"چکیده، توضیح یا یادداشت پژوهشگر",{panel.left+16,panel.top+354,panel.right-16,panel.top+374},C_MUTED,g_fontSmall);
    DrawButton(dc,{panel.left+16,panel.bottom-48,panel.left+164,panel.bottom-12},L"ثبت منبع",true);
    DrawButton(dc,{panel.left+176,panel.bottom-48,panel.left+310,panel.bottom-12},L"پاک‌کردن فرم",false);
    DrawTextBox(dc,L"عنوان اجباری است؛ DOI یا ترکیب عنوان و سال برای شناسایی رکورد تکراری استفاده می‌شود.",{panel.left+330,panel.bottom-43,panel.right-16,panel.bottom-13},C_DIM,g_fontSmall);
}
static bool ProjectWordCharacter(wchar_t c) {
    if(iswalnum(c))return true;
    return (c>=0x0620&&c<=0x064A)||(c>=0x066E&&c<=0x06D3)||(c>=0x06FA&&c<=0x06FC)
        ||(c>=0x0750&&c<=0x077F)||(c>=0x08A0&&c<=0x08FF);
}
static std::wstring ProjectNormalize(std::wstring text) {
    std::wstring out;out.reserve(text.size());
    for(wchar_t c:text){
        if(c==0x064A)c=0x06CC;
        if(c==0x0643)c=0x06A9;
        if((c>=0x064B&&c<=0x065F)||c==0x0670||c==0x200C||c==0x200D||c==0xFEFF)continue;
        c=static_cast<wchar_t>(towlower(c));
        switch(c){
            case 0x00E0:case 0x00E1:case 0x00E2:case 0x00E3:case 0x00E4:case 0x00E5:c=L'a';break;
            case 0x00E7:c=L'c';break;
            case 0x00E8:case 0x00E9:case 0x00EA:case 0x00EB:c=L'e';break;
            case 0x00EC:case 0x00ED:case 0x00EE:case 0x00EF:c=L'i';break;
            case 0x00F1:c=L'n';break;
            case 0x00F2:case 0x00F3:case 0x00F4:case 0x00F5:case 0x00F6:c=L'o';break;
            case 0x00F9:case 0x00FA:case 0x00FB:case 0x00FC:c=L'u';break;
            case 0x00FD:case 0x00FF:c=L'y';break;
        }
        if(ProjectWordCharacter(c))out+=c;
        else if(!out.empty()&&out.back()!=L' ')out+=L' ';
    }
    return Trim(out);
}
static bool ProjectStopWord(const std::wstring& token) {
    static const std::set<std::wstring> stop={
        L"a",L"an",L"the",L"and",L"or",L"but",L"if",L"then",L"for",L"to",L"of",L"in",L"on",L"at",L"by",L"with",L"from",L"into",L"through",L"between",L"about",L"over",L"under",L"is",L"are",L"was",L"were",L"be",L"been",L"being",L"this",L"that",L"these",L"those",L"as",L"it",L"its",L"their",L"our",L"your",L"we",L"they",L"he",L"she",L"not",L"can",L"could",L"may",L"might",L"must",L"should",L"would",L"will",L"do",L"does",L"did",L"have",L"has",L"had",L"using",L"based",L"study",L"studies",L"research",L"paper",L"article",L"result",L"results",L"method",L"methods",L"model",L"models",L"analysis",L"data",L"evidence",L"new",
        L"و",L"یا",L"از",L"به",L"در",L"بر",L"با",L"برای",L"که",L"این",L"آن",L"آنها",L"یک",L"است",L"هستند",L"بود",L"بودند",L"شود",L"شده",L"می",L"های",L"ها",L"را",L"درباره",L"بین",L"روش",L"پژوهش",L"مطالعه",L"مقاله",L"نتایج",L"مدل",L"تحلیل",L"داده",L"شواهد",
        L"في",L"من",L"على",L"إلى",L"عن",L"مع",L"هذا",L"هذه",L"ذلك",L"التي",L"الذي",L"كان",L"كانت",L"يكون",L"دراسة",L"بحث",L"نتائج"
    };
    return stop.find(token)!=stop.end();
}
static std::vector<std::wstring> ProjectTokens(const std::wstring& text) {
    std::wstring normalized=ProjectNormalize(text);std::vector<std::wstring> words;std::wstring token;
    for(wchar_t c:normalized){if(c==L' '){if(!token.empty()){if(token.size()>=2&&!ProjectStopWord(token))words.push_back(token);token.clear();}}else token+=c;}
    if(!token.empty()&&token.size()>=2&&!ProjectStopWord(token))words.push_back(token);
    return words;
}
static std::wstring ProjectCanonicalKey(const std::wstring& raw) {
    std::wstring key=ProjectNormalize(raw);
    static const std::map<std::wstring,std::wstring> aliases={
        {L"general theory of relativity",L"general relativity"},{L"نسبیت عام",L"general relativity"},{L"نظریه نسبیت عام",L"general relativity"},
        {L"relatividad general",L"general relativity"},{L"relativite generale",L"general relativity"},{L"allgemeine relativitat",L"general relativity"},
        {L"quantum theory",L"quantum mechanics"},{L"مکانیک کوانتومی",L"quantum mechanics"},{L"نظریه کوانتومی",L"quantum mechanics"},
        {L"apprentissage automatique",L"machine learning"},{L"یادگیری ماشین",L"machine learning"},
        {L"هوش مصنوعی",L"artificial intelligence"},{L"intelligence artificielle",L"artificial intelligence"},
        {L"سیستم های پیچیده",L"complex systems"},{L"philosophie des sciences",L"philosophy of science"},{L"فلسفه علم",L"philosophy of science"}
    };
    auto it=aliases.find(key);return it==aliases.end()?key:it->second;
}
static unsigned long long ProjectStableHash(const std::wstring& key) {
    const std::string utf=Utf8(key);unsigned long long h=14695981039346656037ULL;
    for(unsigned char c:utf){h^=c;h*=1099511628211ULL;}
    return h;
}
static void ProjectAddPhrase(std::map<std::wstring,unsigned>& features,const std::wstring& raw,unsigned mask) {
    std::wstring key=ProjectCanonicalKey(raw);
    if(key.size()<3||key.size()>100)return;
    features[key]|=mask;
}
static void ProjectAddTextCandidates(std::map<std::wstring,unsigned>& features,const std::wstring& text,unsigned mask) {
    if(features.size()>=64)return;
    auto words=ProjectTokens(text);
    for(int n=2;n<=3;n++){
        if(static_cast<int>(words.size())<n)continue;
        for(size_t i=0;i+static_cast<size_t>(n)<=words.size();i++){
            std::wstring phrase;
            for(int j=0;j<n;j++){if(j)phrase+=L" ";phrase+=words[i+j];}
            if(phrase.size()>=6&&phrase.size()<=80)ProjectAddPhrase(features,phrase,mask);
            if(features.size()>=64)return;
        }
    }
}
static std::vector<std::wstring> ProjectSplitKeywordField(const std::wstring& raw) {
    std::vector<std::wstring> out;std::wstring item;
    for(wchar_t c:raw){
        if(c==L';'||c==L'|'||c==L'\n'||c==L'\r'||c==L','){
            item=Trim(item);if(!item.empty())out.push_back(item);item.clear();
        }else item+=c;
    }
    item=Trim(item);if(!item.empty())out.push_back(item);
    return out;
}
static std::wstring ProjectNodeLabel(const std::wstring& key,const std::wstring& raw) {
    if(key==L"general relativity")return L"General relativity / نسبیت عام";
    if(key==L"quantum mechanics")return L"Quantum mechanics / مکانیک کوانتومی";
    if(key==L"machine learning")return L"Machine learning / یادگیری ماشین";
    if(key==L"artificial intelligence")return L"Artificial intelligence / هوش مصنوعی";
    if(key==L"complex systems")return L"Complex systems / سیستم‌های پیچیده";
    if(key==L"philosophy of science")return L"Philosophy of science / فلسفهٔ علم";
    return raw.empty()?key:raw;
}
struct ProjectGraphAccum {
    std::set<int> records, sourceRecords, titleRecords, abstractRecords;
    std::set<std::wstring> sources;
    std::vector<int> years;
    std::wstring display;
};
struct ProjectGraphPairAccum {
    std::set<int> records;
    bool sourceKeyword=false, textCandidate=false;
};
static ProjectGraphBuildResult BuildProjectGraphData(const std::vector<ImportedRecord>& records,unsigned long long revision) {
    ProjectGraphBuildResult result;result.revision=revision;result.sourceRecordCount=static_cast<int>(records.size());
    if(records.size()>50000){result.error=L"برای کنترل زمان و حافظه، بازسازی گراف در این نسخه حداکثر ۵۰٬۰۰۰ رکورد را در هر پروژه می‌پذیرد. رکوردها را در چند پروژه/بازه تقسیم کنید.";return result;}
    if(records.empty())return result;
    std::vector<std::map<std::wstring,unsigned>> perRecord(records.size());
    std::map<std::wstring,std::set<int>> candidateRecordFrequency;
    std::map<std::wstring,std::wstring> rawLabels;
    for(size_t i=0;i<records.size();i++){
        const auto&r=records[i];auto&features=perRecord[i];
        for(const auto&raw:ProjectSplitKeywordField(r.keywords)){
            if(features.size()>=32)break;
            std::wstring key=ProjectCanonicalKey(raw);if(key.size()<2)continue;
            features[key]|=1u;if(!rawLabels.count(key))rawLabels[key]=raw;
        }
        std::map<std::wstring,unsigned> candidates;
        ProjectAddTextCandidates(candidates,r.title,2u);
        ProjectAddTextCandidates(candidates,r.abstractText,4u);
        for(const auto&z:candidates){
            if(!(features[z.first]&1u))features[z.first]|=z.second;
            candidateRecordFrequency[z.first].insert(static_cast<int>(i));
            if(!rawLabels.count(z.first))rawLabels[z.first]=z.first;
        }
    }
    std::map<std::wstring,ProjectGraphAccum> accum;
    std::vector<std::vector<std::wstring>> keptPerRecord(records.size());
    for(size_t i=0;i<records.size();i++){
        const auto&r=records[i];
        for(const auto&feature:perRecord[i]){
            unsigned mask=feature.second;
            bool explicitKeyword=(mask&1u)!=0;
            if(!explicitKeyword&&candidateRecordFrequency[feature.first].size()<2)continue;
            auto&node=accum[feature.first];node.records.insert(static_cast<int>(i));
            if(explicitKeyword)node.sourceRecords.insert(static_cast<int>(i));
            if(mask&2u)node.titleRecords.insert(static_cast<int>(i));
            if(mask&4u)node.abstractRecords.insert(static_cast<int>(i));
            if(!r.source.empty())node.sources.insert(r.source);
            if(!r.year.empty()){wchar_t* end=nullptr;long y=wcstol(r.year.c_str(),&end,10);if(end!=r.year.c_str()&&!*end&&y>=-5000&&y<=3000)node.years.push_back(static_cast<int>(y));}
            if(node.display.empty())node.display=ProjectNodeLabel(feature.first,rawLabels[feature.first]);
            keptPerRecord[i].push_back(feature.first);
        }
        std::sort(keptPerRecord[i].begin(),keptPerRecord[i].end());
    }
    std::vector<std::wstring> ranked;ranked.reserve(accum.size());
    for(const auto&z:accum)ranked.push_back(z.first);
    std::stable_sort(ranked.begin(),ranked.end(),[&](const std::wstring&a,const std::wstring&b){
        const auto&x=accum[a];const auto&y=accum[b];
        if(x.records.size()!=y.records.size())return x.records.size()>y.records.size();
        if(x.sourceRecords.size()!=y.sourceRecords.size())return x.sourceRecords.size()>y.sourceRecords.size();
        return a<b;
    });
    if(ranked.size()>500)ranked.resize(500);
    std::set<std::wstring> chosen(ranked.begin(),ranked.end());
    std::map<std::wstring,int> nodeIndex;
    for(const auto&key:ranked){
        const auto&a=accum[key];ProjectGraphNode n;n.key=key;n.label=a.display;n.id=L"p_"+std::to_wstring(ProjectStableHash(key));
        n.documentFrequency=static_cast<int>(a.records.size());n.sourceKeywordFrequency=static_cast<int>(a.sourceRecords.size());
        n.titleCandidateFrequency=static_cast<int>(a.titleRecords.size());n.abstractCandidateFrequency=static_cast<int>(a.abstractRecords.size());
        n.recordIndexes.assign(a.records.begin(),a.records.end());n.sources.assign(a.sources.begin(),a.sources.end());n.years=a.years;
        for(int i=0;i<GKE_NODE_COUNT;i++)if(ProjectNormalize(U8(GKE_NODES[i].label))==key){n.globalSnapshotIndex=i;result.matchedSnapshotCount++;break;}
        nodeIndex[key]=static_cast<int>(result.nodes.size());result.nodes.push_back(std::move(n));
    }
    std::map<std::pair<std::wstring,std::wstring>,ProjectGraphPairAccum> pairCounts;
    for(size_t i=0;i<keptPerRecord.size();i++){
        std::vector<std::wstring> keys;
        for(const auto&key:keptPerRecord[i])if(chosen.count(key))keys.push_back(key);
        for(size_t a=0;a<keys.size();a++)for(size_t b=a+1;b<keys.size();b++){
            auto&pair=pairCounts[{keys[a],keys[b]}];pair.records.insert(static_cast<int>(i));
            unsigned ma=perRecord[i][keys[a]],mb=perRecord[i][keys[b]];
            if((ma|mb)&1u)pair.sourceKeyword=true;
            if((ma|mb)&6u)pair.textCandidate=true;
        }
    }
    std::vector<ProjectGraphEdge> edges;edges.reserve(pairCounts.size());
    for(const auto&z:pairCounts){
        auto ia=nodeIndex.find(z.first.first),ib=nodeIndex.find(z.first.second);if(ia==nodeIndex.end()||ib==nodeIndex.end())continue;
        ProjectGraphEdge edge;edge.a=ia->second;edge.b=ib->second;edge.documentFrequency=static_cast<int>(z.second.records.size());
        edge.recordIndexes.assign(z.second.records.begin(),z.second.records.end());edge.hasSourceKeyword=z.second.sourceKeyword;edge.hasTextCandidate=z.second.textCandidate;
        int da=result.nodes[edge.a].documentFrequency,db=result.nodes[edge.b].documentFrequency,den=da+db-edge.documentFrequency;
        edge.jaccard=den>0?static_cast<double>(edge.documentFrequency)/den:0.0;
        edges.push_back(std::move(edge));
    }
    std::stable_sort(edges.begin(),edges.end(),[](const ProjectGraphEdge&a,const ProjectGraphEdge&b){
        if(a.documentFrequency!=b.documentFrequency)return a.documentFrequency>b.documentFrequency;
        if(a.jaccard!=b.jaccard)return a.jaccard>b.jaccard;
        if(a.a!=b.a)return a.a<b.a;return a.b<b.b;
    });
    if(edges.size()>10000)edges.resize(10000);
    result.edges=std::move(edges);
    for(auto&node:result.nodes)node.degree=0;
    for(const auto&e:result.edges){result.nodes[e.a].degree++;result.nodes[e.b].degree++;}
    result.order.resize(result.nodes.size());for(size_t i=0;i<result.order.size();i++)result.order[i]=static_cast<int>(i);
    std::stable_sort(result.order.begin(),result.order.end(),[&](int a,int b){
        if(result.nodes[a].degree!=result.nodes[b].degree)return result.nodes[a].degree>result.nodes[b].degree;
        return result.nodes[a].documentFrequency>result.nodes[b].documentFrequency;
    });
    return result;
}
static DWORD WINAPI ProjectGraphWorker(LPVOID raw) {
    std::unique_ptr<ProjectGraphRequest> job(static_cast<ProjectGraphRequest*>(raw));
    auto result=new ProjectGraphBuildResult(BuildProjectGraphData(job->records,job->revision));
    if(!PostMessageW(job->owner,WM_GKE_PROJECT_GRAPH_RESULT,0,reinterpret_cast<LPARAM>(result)))delete result;
    return 0;
}
static void MarkProjectGraphStale() {
    ++g_projectRevision;g_projectGraphStale=true;
    if(g_hwnd)InvalidateRect(g_hwnd,nullptr,FALSE);
}
static void BuildProjectGraphAsync() {
    if(g_projectGraphBusy)return;
    if(g_importedRecords.empty()){MessageBoxW(g_hwnd,L"ابتدا داده وارد کنید یا یک منبع را ثبت کنید.",L"گراف پروژه",MB_OK|MB_ICONINFORMATION|MB_RTLREADING);return;}
    auto request=new ProjectGraphRequest;request->owner=g_hwnd;request->revision=g_projectRevision;request->records=g_importedRecords;
    HANDLE thread=CreateThread(nullptr,0,ProjectGraphWorker,request,0,nullptr);
    if(!thread){delete request;MessageBoxW(g_hwnd,L"شروع بازسازی گراف ناموفق بود.",L"گراف پروژه",MB_OK|MB_ICONERROR);return;}
    CloseHandle(thread);g_projectGraphBusy=true;SetStatus(L"در حال استخراج مفاهیم و محاسبهٔ روابط پروژه…");InvalidateRect(g_hwnd,nullptr,FALSE);
}
static RECT ProjectGraphCanvas() { return RECT{242,292,std::max(620,g_width-322),g_height-83}; }
static std::vector<int> VisibleProjectGraphNodes() {
    std::vector<int> visible;if(g_projectGraphNodes.empty())return visible;
    std::wstring q=ProjectNormalize(GetText(IDC_PROJECT_GRAPH_SEARCH));
    for(int ix:g_projectGraphOrder){
        if(static_cast<int>(visible.size())>=100)break;
        if(!q.empty()&&ProjectNormalize(g_projectGraphNodes[ix].label).find(q)==std::wstring::npos)continue;
        visible.push_back(ix);
    }
    if(!q.empty()&&visible.empty()){
        for(size_t i=0;i<g_projectGraphNodes.size()&&visible.size()<100;i++)
            if(ProjectNormalize(g_projectGraphNodes[i].key).find(q)!=std::wstring::npos)visible.push_back(static_cast<int>(i));
    }
    return visible;
}
static void EnsureProjectGraphPositions(RECT canvas,const std::vector<int>& visible) {
    int w=std::max(1,static_cast<int>(canvas.right-canvas.left)),h=std::max(1,static_cast<int>(canvas.bottom-canvas.top));
    int connected=0;for(int i:visible)if(g_projectGraphNodes[i].degree>0)connected++;
    int rank=0,isolated=0;
    for(int i:visible){auto&node=g_projectGraphNodes[i];
        if(node.degree>0){
            double angle=rank*2.399963229728653;double radius=.05+.40*sqrt(static_cast<double>(rank+1)/std::max(1,connected));
            node.position.x=canvas.left+w*(.5+cos(angle)*radius);node.position.y=canvas.top+h*(.5+sin(angle)*radius);rank++;
        }else{
            double angle=isolated*2.399963229728653;node.position.x=canvas.left+w*(.5+cos(angle)*.46);node.position.y=canvas.top+h*(.5+sin(angle)*.46);isolated++;
        }
    }
}
static int HitProjectGraphNode(int x,int y) {
    RECT area=ProjectGraphCanvas();auto visible=VisibleProjectGraphNodes();
    EnsureProjectGraphPositions({area.left+10,area.top+10,area.right-10,area.bottom-10},visible);
    int best=-1;double bestDistance=1e9;
    for(int id:visible){double dx=g_projectGraphNodes[id].position.x-x,dy=g_projectGraphNodes[id].position.y-y,d=dx*dx+dy*dy;if(d<18*18&&d<bestDistance){best=id;bestDistance=d;}}
    return best;
}
static void DrawProjectGraphCanvas(HDC dc) {
    RECT area=ProjectGraphCanvas();RoundPanel(dc,area,RGB(7,14,22),C_LINE);
    RECT canvas{area.left+10,area.top+10,area.right-10,area.bottom-10};
    if(g_projectGraphNodes.empty()){
        std::wstring message=g_projectGraphBusy?L"در حال محاسبهٔ گراف پروژه…":L"برای ساخت گراف از رکوردهای فعلی، «بازسازی گراف» را انتخاب کنید.";
        DrawTextBox(dc,message,canvas,C_MUTED,g_fontBold,DT_CENTER|DT_VCENTER|DT_WORDBREAK|DT_RTLREADING);return;
    }
    if(g_projectGraphStale){
        DrawTextBox(dc,L"رکوردهای پروژه تغییر کرده‌اند؛ برای بازسازی شبکه، دکمهٔ «بازسازی گراف» را بزنید.",{canvas.left+20,canvas.top+8,canvas.right-20,canvas.top+35},C_AMBER,g_fontSmall,DT_CENTER|DT_VCENTER);canvas.top+=36;
    }
    auto visible=VisibleProjectGraphNodes();if(visible.empty()){
        DrawTextBox(dc,L"مفهومی با این عبارت پیدا نشد.",canvas,C_MUTED,g_fontBold,DT_CENTER|DT_VCENTER);return;
    }
    HPEN grid=CreatePen(PS_SOLID,1,RGB(15,29,42));auto old=SelectObject(dc,grid);
    for(int xx=canvas.left+24;xx<canvas.right;xx+=32){MoveToEx(dc,xx,canvas.top,nullptr);LineTo(dc,xx,canvas.bottom);}
    for(int yy=canvas.top+24;yy<canvas.bottom;yy+=32){MoveToEx(dc,canvas.left,yy,nullptr);LineTo(dc,canvas.right,yy);}
    SelectObject(dc,old);DeleteObject(grid);
    EnsureProjectGraphPositions({canvas.left+8,canvas.top+8,canvas.right-8,canvas.bottom-8},visible);
    std::vector<bool> shown(g_projectGraphNodes.size(),false);for(int ix:visible)shown[ix]=true;
    HPEN edgePen=CreatePen(PS_SOLID,1,RGB(32,105,125));old=SelectObject(dc,edgePen);
    for(const auto&e:g_projectGraphEdges){
        if(e.documentFrequency<g_projectGraphMinEdge||!shown[e.a]||!shown[e.b])continue;
        MoveToEx(dc,static_cast<int>(g_projectGraphNodes[e.a].position.x),static_cast<int>(g_projectGraphNodes[e.a].position.y),nullptr);
        LineTo(dc,static_cast<int>(g_projectGraphNodes[e.b].position.x),static_cast<int>(g_projectGraphNodes[e.b].position.y));
    }
    SelectObject(dc,old);DeleteObject(edgePen);
    std::vector<bool> adjacent(g_projectGraphNodes.size(),false);
    if(g_selectedProjectConcept>=0&&g_selectedProjectConcept<static_cast<int>(g_projectGraphNodes.size()))
        for(const auto&e:g_projectGraphEdges){if(e.a==g_selectedProjectConcept)adjacent[e.b]=true;if(e.b==g_selectedProjectConcept)adjacent[e.a]=true;}
    for(int ix:visible){
        const auto&n=g_projectGraphNodes[ix];int x=static_cast<int>(n.position.x),y=static_cast<int>(n.position.y);
        int radius=4+static_cast<int>(std::min(7.0,sqrt(static_cast<double>(std::max(1,n.documentFrequency)))*1.25));
        COLORREF colour=ix==g_selectedProjectConcept?RGB(238,254,255):(adjacent[ix]?C_CYAN:(n.globalSnapshotIndex>=0?C_GREEN:C_BLUE));
        HBRUSH brush=CreateSolidBrush(colour);HPEN pen=CreatePen(PS_SOLID,1,colour);auto ob=SelectObject(dc,brush);auto op=SelectObject(dc,pen);
        Ellipse(dc,x-radius,y-radius,x+radius+1,y+radius+1);SelectObject(dc,ob);SelectObject(dc,op);DeleteObject(brush);DeleteObject(pen);
        if(ix==g_selectedProjectConcept||adjacent[ix]||n.documentFrequency>=2){
            RECT label{x-88,y+radius+3,x+88,y+radius+21};
            DrawTextBox(dc,n.label,label,ix==g_selectedProjectConcept?C_TEXT:RGB(160,194,210),g_fontSmall,DT_CENTER|DT_SINGLELINE|DT_END_ELLIPSIS);
        }
    }
    DrawTextBox(dc,L"آبی: پروژه  ·  سبز: تطبیق دقیق با گراف پایه  ·  روابط: هم‌وقوعی در رکورد",{area.left+14,area.bottom-25,area.right-14,area.bottom-7},C_DIM,g_fontSmall,DT_LEFT|DT_VCENTER|DT_SINGLELINE);
}
static void DrawProjectGraphInspector(HDC dc) {
    RECT r{g_width-300,292,g_width-12,g_height-47};RoundPanel(dc,r,C_SIDE,C_LINE);
    DrawTextBox(dc,L"جزئیات مفهوم پروژه",{r.left+14,r.top+12,r.right-14,r.top+38},C_TEXT,g_fontBold);
    int ix=g_selectedProjectConcept;
    if(ix<0||ix>=static_cast<int>(g_projectGraphNodes.size())){
        DrawTextBox(dc,L"برای مشاهدهٔ رکوردهای پشتیبان، یک گره را انتخاب کنید.",{r.left+16,r.top+65,r.right-16,r.top+125},C_MUTED,g_fontSmall,DT_RIGHT|DT_WORDBREAK|DT_RTLREADING);return;
    }
    const auto&n=g_projectGraphNodes[ix];
    DrawTextBox(dc,n.label,{r.left+14,r.top+48,r.right-14,r.top+100},C_CYAN,g_fontBold,DT_RIGHT|DT_WORDBREAK|DT_RTLREADING);
    DrawTextBox(dc,L"رکوردهای پشتیبان: "+Number(n.documentFrequency),{r.left+14,r.top+110,r.right-14,r.top+135},C_TEXT,g_fontSmall);
    DrawTextBox(dc,L"کلیدواژهٔ صریح: "+Number(n.sourceKeywordFrequency),{r.left+14,r.top+141,r.right-14,r.top+165},C_GREEN,g_fontSmall);
    DrawTextBox(dc,L"نامزد عنوان: "+Number(n.titleCandidateFrequency),{r.left+14,r.top+171,r.right-14,r.top+195},C_AMBER,g_fontSmall);
    DrawTextBox(dc,L"نامزد چکیده: "+Number(n.abstractCandidateFrequency),{r.left+14,r.top+201,r.right-14,r.top+225},C_MUTED,g_fontSmall);
    DrawTextBox(dc,n.globalSnapshotIndex>=0?L"تطبیق دقیق با snapshot گراف پایه":L"تطبیق دقیق در snapshot پیدا نشد.",{r.left+14,r.top+235,r.right-14,r.top+275},n.globalSnapshotIndex>=0?C_GREEN:C_DIM,g_fontSmall,DT_RIGHT|DT_WORDBREAK|DT_RTLREADING);
    DrawTextBox(dc,L"منابع",{r.left+14,r.top+285,r.right-14,r.top+307},C_TEXT,g_fontBold);
    int y=r.top+312;for(size_t i=0;i<n.sources.size()&&i<5;i++){DrawTextBox(dc,n.sources[i],{r.left+14,y,r.right-14,y+19},C_MUTED,g_fontSmall,DT_RIGHT|DT_END_ELLIPSIS);y+=21;}
    DrawTextBox(dc,L"رکوردهای نمونه",{r.left+14,y+6,r.right-14,y+28},C_TEXT,g_fontBold);y+=34;
    int shown=0;for(int ri:n.recordIndexes){if(shown++>=std::min(8,static_cast<int>((r.bottom-y-60)/26)))break;const auto&rec=g_importedRecords[ri];DrawTextBox(dc,rec.title,{r.left+14,y,r.right-14,y+21},C_MUTED,g_fontSmall,DT_RIGHT|DT_END_ELLIPSIS);y+=25;}
    DrawTextBox(dc,L"تفسیر: این گره/رابطه نشانگر حضور در رکورد است، نه تأیید علمی یا رابطهٔ علّی.",{r.left+14,r.bottom-64,r.right-14,r.bottom-10},C_AMBER,g_fontSmall,DT_RIGHT|DT_WORDBREAK|DT_RTLREADING);
}
static void DrawProjectGraphPage(HDC dc) {
    int x=240,w=g_width-264;
    DrawTextBox(dc,L"گراف دانش پروژه",{x,112,x+w,145},C_TEXT,g_fontTitle);
    DrawTextBox(dc,L"شبکه از داده‌های واردشده ساخته می‌شود؛ کلیدواژهٔ منبع و نامزدهای استخراج‌شده از متن جداگانه علامت‌گذاری می‌شوند.",{x,145,x+w,168},C_MUTED,g_fontSmall);
    int gap=8,kw=(w-gap*3)/4,y=210;
    Kpi(dc,{x,y,x+kw,y+76},Number(g_importedRecords.size()),L"رکورد پروژه",L"منبع داده");
    Kpi(dc,{x+kw+gap,y,x+2*kw+gap,y+76},Number(g_projectGraphNodes.size()),L"مفهوم استخراج‌شده",g_projectGraphStale?L"نیازمند بازسازی":L"محاسبه‌شده",C_BLUE);
    Kpi(dc,{x+2*(kw+gap),y,x+3*kw+2*gap,y+76},Number(g_projectGraphEdges.size()),L"رابطهٔ هم‌وقوعی",L"در رکوردها",C_AMBER);
    Kpi(dc,{x+3*(kw+gap),y,x+w,y+76},Number(g_projectGraphBuiltRevision?std::count_if(g_projectGraphNodes.begin(),g_projectGraphNodes.end(),[](const auto&n){return n.globalSnapshotIndex>=0;}):0),L"تطبیق دقیق",L"با snapshot پایه",C_GREEN);
    DrawButton(dc,{x+w-350,176,x+w-200,207},L"بازسازی گراف",true);
    DrawButton(dc,{x+w-190,176,x+w-62,207},L"خروجی گراف",false);
    if(g_projectGraphBusy)DrawTextBox(dc,L"در حال محاسبه…",{x+w-540,178,x+w-360,204},C_AMBER,g_fontSmall,DT_LEFT|DT_VCENTER);
    else if(g_projectGraphStale)DrawTextBox(dc,L"داده تغییر کرده",{x+w-540,178,x+w-360,204},C_AMBER,g_fontSmall,DT_LEFT|DT_VCENTER);
    DrawProjectGraphCanvas(dc);DrawProjectGraphInspector(dc);
}
static void ExportProjectGraph(const std::wstring& path,std::wstring& error) {
    std::wstring ext=ExtensionOf(path);std::wostringstream out;
    if(ext==L".json"){
        out<<L"{\"summary\":{\"records\":"<<g_importedRecords.size()<<L",\"nodes\":"<<g_projectGraphNodes.size()<<L",\"edges\":"<<g_projectGraphEdges.size()<<L",\"stale\":"<<(g_projectGraphStale?L"true":L"false")<<L"},\"nodes\":[";
        for(size_t i=0;i<g_projectGraphNodes.size();i++){
            const auto&n=g_projectGraphNodes[i];
            if(i)out<<L",";
            out<<L"{\"id\":"<<JsonEscape(n.id)<<L",\"label\":"<<JsonEscape(n.label)<<L",\"concept_key\":"<<JsonEscape(n.key)
               <<L",\"project_document_frequency\":"<<n.documentFrequency<<L",\"source_keyword_document_frequency\":"<<n.sourceKeywordFrequency
               <<L",\"title_candidate_document_frequency\":"<<n.titleCandidateFrequency<<L",\"abstract_candidate_document_frequency\":"<<n.abstractCandidateFrequency
               <<L",\"global_snapshot_node_id\":"<<(n.globalSnapshotIndex>=0?JsonEscape(U8(GKE_NODES[n.globalSnapshotIndex].id)):L"null")
               <<L",\"supporting_record_ids\":[";
            for(size_t j=0;j<n.recordIndexes.size();j++){if(j)out<<L",";out<<JsonEscape(g_importedRecords[n.recordIndexes[j]].id);}
            out<<L"]}";
        }
        out<<L"],\"edges\":[";
        for(size_t i=0;i<g_projectGraphEdges.size();i++){
            const auto&e=g_projectGraphEdges[i];if(i)out<<L",";
            out<<L"{\"source\":"<<JsonEscape(g_projectGraphNodes[e.a].id)<<L",\"target\":"<<JsonEscape(g_projectGraphNodes[e.b].id)
               <<L",\"relation\":\"document_level_cooccurrence\",\"project_document_frequency\":"<<e.documentFrequency
               <<L",\"jaccard\":"<<e.jaccard<<L",\"provenance_classes\":[";
            if(e.hasSourceKeyword)out<<L"\"source_keyword\"";
            if(e.hasSourceKeyword&&e.hasTextCandidate)out<<L",";
            if(e.hasTextCandidate)out<<L"\"text_candidate\"";
            out<<L"],\"supporting_record_ids\":[";
            for(size_t j=0;j<e.recordIndexes.size();j++){if(j)out<<L",";out<<JsonEscape(g_importedRecords[e.recordIndexes[j]].id);}
            out<<L"],\"claim_boundary\":\"Co-occurrence only; no causal or evidential relation inferred.\"}";
        }
        out<<L"],\"limitations\":[\"Text-derived phrases are candidates, not verified ontology concepts.\",\"Exact normalized-label matches do not establish broad semantic equivalence.\",\"Project and bundled snapshot frequencies are kept separate.\"]}";
    }else if(ext==L".jsonl"||ext==L".ndjson"){
        for(const auto&n:g_projectGraphNodes){
            out<<L"{\"record_type\":\"node\",\"id\":"<<JsonEscape(n.id)<<L",\"label\":"<<JsonEscape(n.label)
               <<L",\"concept_key\":"<<JsonEscape(n.key)<<L",\"project_document_frequency\":"<<n.documentFrequency
               <<L",\"source_keyword_document_frequency\":"<<n.sourceKeywordFrequency<<L",\"title_candidate_document_frequency\":"<<n.titleCandidateFrequency
               <<L",\"abstract_candidate_document_frequency\":"<<n.abstractCandidateFrequency<<L",\"global_snapshot_match\":"<<(n.globalSnapshotIndex>=0?L"true":L"false")<<L"}\n";
        }
        for(const auto&e:g_projectGraphEdges){
            out<<L"{\"record_type\":\"edge\",\"source\":"<<JsonEscape(g_projectGraphNodes[e.a].id)<<L",\"target\":"<<JsonEscape(g_projectGraphNodes[e.b].id)
               <<L",\"relation\":\"document_level_cooccurrence\",\"project_document_frequency\":"<<e.documentFrequency<<L",\"jaccard\":"<<e.jaccard<<L"}\n";
        }
    }else{
        wchar_t d=ext==L".tsv"?L'\t':L',';
        out<<L"record_type"<<d<<L"id"<<d<<L"label"<<d<<L"source"<<d<<L"target"<<d<<L"relation"<<d<<L"project_document_frequency"<<d
           <<L"source_keyword_document_frequency"<<d<<L"title_candidate_document_frequency"<<d<<L"abstract_candidate_document_frequency"<<d<<L"supporting_record_ids\r\n";
        for(const auto&n:g_projectGraphNodes){
            out<<L"node"<<d<<CsvCell(n.id,d)<<d<<CsvCell(n.label,d)<<d<<d<<d<<L"project_concept"<<d<<n.documentFrequency<<d<<n.sourceKeywordFrequency
               <<d<<n.titleCandidateFrequency<<d<<n.abstractCandidateFrequency<<d;
            for(size_t j=0;j<n.recordIndexes.size();j++){if(j)out<<L";";out<<CsvCell(g_importedRecords[n.recordIndexes[j]].id,d);}
            out<<L"\r\n";
        }
        for(const auto&e:g_projectGraphEdges){
            out<<L"edge"<<d<<d<<d<<CsvCell(g_projectGraphNodes[e.a].id,d)<<d<<CsvCell(g_projectGraphNodes[e.b].id,d)
               <<d<<L"document_level_cooccurrence"<<d<<e.documentFrequency<<d<<d<<d<<d;
            for(size_t j=0;j<e.recordIndexes.size();j++){if(j)out<<L";";out<<CsvCell(g_importedRecords[e.recordIndexes[j]].id,d);}
            out<<L"\r\n";
        }
    }
    if(!WriteTextFile(path,out.str(),error))return;
}
static std::vector<int> VisibleRecordIndices() {
    std::vector<int> out;std::wstring q=Lower(GetText(IDC_RECORD_SEARCH));
    for(size_t i=0;i<g_importedRecords.size();i++){
        const auto&r=g_importedRecords[i];
        std::wstring hay=Lower(r.title+L" "+r.authors+L" "+r.year+L" "+r.doi+L" "+r.keywords+L" "+r.abstractText);
        if(q.empty()||hay.find(q)!=std::wstring::npos)out.push_back(static_cast<int>(i));
    }
    return out;
}
static void DrawRecordsPage(HDC dc) {
    int x=240,w=g_width-264;DrawTextBox(dc,L"رکوردهای پروژه",{x,112,x+w,145},C_TEXT,g_fontTitle);
    DrawTextBox(dc,L"منابع واردشده و ثبت‌های دستی را جست‌وجو و بازبینی کنید. این رکوردها از snapshot گراف اصلی جدا نگه داشته می‌شوند.",{x,145,x+w,168},C_MUTED,g_fontSmall);
    DrawTextBox(dc,Number(g_importedRecords.size())+L" رکورد در پروژه",{x+390,178,x+w,201},C_CYAN,g_fontBold,DT_LEFT|DT_VCENTER);
    int top=218,bottom=g_height-68;int listW=std::max(300,static_cast<int>(w*.39));
    RECT list{x,top,x+listW,bottom},detail{x+listW+12,top,x+w,bottom};
    RoundPanel(dc,list,C_PANEL,C_LINE);RoundPanel(dc,detail,C_PANEL,C_LINE);
    PanelTitle(dc,{list.left+12,list.top+9,list.right-12,list.top+45},L"فهرست منابع",L"RECORD LIST");
    auto visible=VisibleRecordIndices();
    if(g_recordOffset<0)g_recordOffset=0;
    int rowTop=list.top+53,rowHeight=35,visibleRows=std::max(1,static_cast<int>(list.bottom-rowTop-54)/rowHeight);
    if(g_recordOffset>std::max(0,static_cast<int>(visible.size())-visibleRows))g_recordOffset=std::max(0,static_cast<int>(visible.size())-visibleRows);
    for(int row=0;row<visibleRows&&g_recordOffset+row<static_cast<int>(visible.size());row++){
        int idx=visible[g_recordOffset+row];const auto&r=g_importedRecords[idx];
        RECT box{list.left+10,rowTop+row*rowHeight,list.right-10,rowTop+(row+1)*rowHeight-2};
        if(idx==g_selectedRecord)RoundPanel(dc,box,C_PANEL3,C_CYAN);else Fill(dc,box,RGB(11,22,33));
        DrawTextBox(dc,r.title,{box.left+8,box.top+2,box.right-8,box.top+18},idx==g_selectedRecord?C_TEXT:C_MUTED,g_fontSmall,DT_RIGHT|DT_END_ELLIPSIS);
        DrawTextBox(dc,r.year+L"  ·  "+r.authors,{box.left+8,box.top+17,box.right-8,box.bottom-2},C_DIM,g_fontSmall,DT_RIGHT|DT_END_ELLIPSIS);
    }
    DrawTextBox(dc,Number(visible.size())+L" نتیجه",{list.left+12,list.bottom-25,list.right-85,list.bottom-8},C_DIM,g_fontSmall,DT_LEFT|DT_VCENTER);
    DrawTextBox(dc,L"چرخ ماوس: پیمایش فهرست",{list.right-145,list.bottom-25,list.right-12,list.bottom-8},C_DIM,g_fontSmall,DT_LEFT|DT_VCENTER);
    PanelTitle(dc,{detail.left+14,detail.top+9,detail.right-14,detail.top+45},L"جزئیات منبع",L"RECORD INSPECTOR");
    int ix=g_selectedRecord;
    if(ix<0||ix>=static_cast<int>(g_importedRecords.size())){
        DrawTextBox(dc,L"برای دیدن جزئیات، یک رکورد را از فهرست انتخاب کنید.",{detail.left+18,detail.top+75,detail.right-18,detail.top+120},C_MUTED,g_fontSmall,DT_CENTER|DT_WORDBREAK);
    }else{
        const auto&r=g_importedRecords[ix];
        DrawTextBox(dc,r.title,{detail.left+18,detail.top+55,detail.right-18,detail.top+105},C_CYAN,g_fontBold,DT_RIGHT|DT_WORDBREAK|DT_RTLREADING);
        DrawTextBox(dc,L"نویسنده: "+(r.authors.empty()?L"نامشخص":r.authors),{detail.left+18,detail.top+110,detail.right-18,detail.top+136},C_TEXT,g_fontSmall,DT_RIGHT|DT_END_ELLIPSIS);
        DrawTextBox(dc,L"سال: "+(r.year.empty()?L"نامشخص":r.year)+L"   ·   نوع: "+(r.type.empty()?L"نامشخص":r.type),{detail.left+18,detail.top+139,detail.right-18,detail.top+164},C_MUTED,g_fontSmall,DT_RIGHT|DT_END_ELLIPSIS);
        DrawTextBox(dc,L"DOI: "+(r.doi.empty()?L"—":r.doi),{detail.left+18,detail.top+167,detail.right-18,detail.top+191},C_MUTED,g_fontSmall,DT_RIGHT|DT_END_ELLIPSIS);
        DrawTextBox(dc,L"منشأ: "+(r.source.empty()?L"نامشخص":r.source),{detail.left+18,detail.top+194,detail.right-18,detail.top+218},C_DIM,g_fontSmall,DT_RIGHT|DT_END_ELLIPSIS);
        DrawTextBox(dc,L"چکیده / یادداشت",{detail.left+18,detail.top+230,detail.right-18,detail.top+252},C_MUTED,g_fontSmall);
        DrawTextBox(dc,r.abstractText.empty()?L"برای این رکورد چکیده یا توضیحی ثبت نشده است.":r.abstractText,{detail.left+18,detail.top+256,detail.right-18,detail.bottom-68},C_TEXT,g_fontSmall,DT_RIGHT|DT_WORDBREAK|DT_RTLREADING);
        DrawTextBox(dc,L"URL: "+(r.url.empty()?L"—":r.url),{detail.left+18,detail.bottom-61,detail.right-170,detail.bottom-40},C_DIM,g_fontSmall,DT_LEFT|DT_END_ELLIPSIS);
        DrawButton(dc,{detail.right-156,detail.bottom-54,detail.right-12,detail.bottom-14},L"حذف رکورد",false);
    }
}
static void DrawProjectsPage(HDC dc) {
    int x=240,w=g_width-264;DrawTextBox(dc,L"پروژه‌ها و ذخیره‌سازی",{x,112,x+w,145},C_TEXT,g_fontTitle);
    DrawTextBox(dc,L"یک فایل پروژه، داده‌های واردشده و وضعیت پژوهش را در یک بستهٔ قابل انتقال نگه می‌دارد.",{x,145,x+w,168},C_MUTED,g_fontSmall);
    RECT a{x,184,x+static_cast<int>(w*.60),g_height-68},b{ x+static_cast<int>(w*.60)+12,184,x+w,g_height-68};
    RoundPanel(dc,a,C_PANEL,C_LINE);RoundPanel(dc,b,C_PANEL,C_LINE);
    PanelTitle(dc,{a.left+15,a.top+12,a.right-15,a.top+52},L"وضعیت پروژه",L"PROJECT STATUS");
    DrawTextBox(dc,L"نام فایل پروژه",{a.left+16,a.top+69,a.right-16,a.top+91},C_MUTED,g_fontSmall);
    DrawTextBox(dc,g_currentProject.empty()?L"پروژهٔ بدون نام / ذخیره‌نشده":g_currentProject,{a.left+16,a.top+94,a.right-16,a.top+140},C_TEXT,g_fontBold,DT_RIGHT|DT_WORDBREAK|DT_RTLREADING);
    DrawTextBox(dc,L"تعداد رکوردهای واردشده: "+Number(g_importedRecords.size()),{a.left+16,a.top+154,a.right-16,a.top+180},C_CYAN,g_fontBold);
    DrawTextBox(dc,g_projectDirty?L"وضعیت: تغییرات ذخیره‌نشده":L"وضعیت: ذخیره شده",{a.left+16,a.top+188,a.right-16,a.top+213},g_projectDirty?C_AMBER:C_GREEN,g_fontSmall);
    DrawTextBox(dc,L"ذخیرهٔ خودکار",{a.left+16,a.top+239,a.right-16,a.top+261},C_MUTED,g_fontSmall);
    DrawTextBox(dc,g_config.autoSave?L"فعال — پس از ورود داده و تغییرات مهم":L"غیرفعال — ذخیرهٔ دستی لازم است",{a.left+16,a.top+264,a.right-16,a.top+288},C_TEXT,g_fontSmall);
    DrawTextBox(dc,L"فرمت فایل پروژه: GKEPROJ (متن UTF-8 با ساختار مشخص). برای تبادل با نرم‌افزارهای دیگر از CSV، RIS، BibTeX یا JSONL خروجی بگیرید.",{a.left+16,a.top+306,a.right-16,a.top+366},C_DIM,g_fontSmall,DT_RIGHT|DT_WORDBREAK|DT_RTLREADING);
    PanelTitle(dc,{b.left+14,b.top+12,b.right-14,b.top+52},L"عملیات سریع",L"PROJECT ACTIONS");
    DrawButton(dc,{b.left+15,b.top+75,b.right-15,b.top+119},L"پروژهٔ جدید",true);
    DrawButton(dc,{b.left+15,b.top+131,b.right-15,b.top+175},L"بازکردن پروژه…",false);
    DrawButton(dc,{b.left+15,b.top+187,b.right-15,b.top+231},L"ذخیره",false);
    DrawButton(dc,{b.left+15,b.top+243,b.right-15,b.top+287},L"ذخیره با نام جدید…",false);
    DrawButton(dc,{b.left+15,b.top+299,b.right-15,b.top+343},L"خروجی گرفتن…",false);
}
static void DrawSettingsPage(HDC dc) {
    int x=240,w=g_width-264;DrawTextBox(dc,L"تنظیمات برنامه",{x,112,x+w,145},C_TEXT,g_fontTitle);
    DrawTextBox(dc,L"رفتار عمومی، ذخیره‌سازی، نمایش و مقصد خروجی را برای شیوهٔ کار خود تنظیم کنید.",{x,145,x+w,168},C_MUTED,g_fontSmall);
    RECT a{x,184,x+w, g_height-68};RoundPanel(dc,a,C_PANEL,C_LINE);
    PanelTitle(dc,{a.left+15,a.top+12,a.right-15,a.top+52},L"تنظیمات عمومی",L"GENERAL PREFERENCES");
    DrawTextBox(dc,L"پوشهٔ پیش‌فرض خروجی",{a.left+16,a.top+64,a.right-16,a.top+86},C_MUTED,g_fontSmall);
    DrawButton(dc,{a.right-144,a.top+98,a.right-18,a.top+134},L"انتخاب پوشه…",false);
    DrawTextBox(dc,L"صفحهٔ آغازین",{a.left+16,a.top+254,a.left+250,a.top+278},C_MUTED,g_fontSmall);
    DrawTextBox(dc,L"حداکثر گره‌های گراف",{a.left+315,a.top+254,a.left+560,a.top+278},C_MUTED,g_fontSmall);
    DrawTextBox(dc,L"ذخیرهٔ خودکار: فایل محلی در پوشهٔ AppData یا پروژهٔ جاری؛ کلیدهای API در فایل پروژه قرار نمی‌گیرند.",{a.left+16,a.top+300,a.right-16,a.top+334},C_DIM,g_fontSmall,DT_RIGHT|DT_WORDBREAK|DT_RTLREADING);
    DrawTextBox(dc,L"حریم خصوصی: تنظیمات با DPAPI ویندوز رمزنگاری و به حساب کاربر فعلی متصل است.",{a.left+16,a.top+336,a.right-16,a.top+370},C_GREEN,g_fontSmall,DT_RIGHT|DT_WORDBREAK|DT_RTLREADING);
    DrawButton(dc,{a.left+15,a.bottom-48,a.left+180,a.bottom-12},L"ذخیرهٔ تنظیمات",true);
    DrawButton(dc,{a.left+192,a.bottom-48,a.left+330,a.bottom-12},L"بازنشانی تنظیمات",false);
}

static void DrawSidebar(HDC dc) {
    RECT r{0,58,220,g_height-28};Fill(dc,r,C_SIDE);
    DrawTextBox(dc,L"فضای پژوهش",{18,73,204,97},C_DIM,g_fontSmall);
    DrawTextBox(dc,L"پروژهٔ دانش جهانی",{18,98,204,124},C_TEXT,g_fontBold);
    const wchar_t* names[]={L"نمای کلی",L"گراف دانش پایه",L"اطلس تاریخی",L"پوشش منابع",L"ارزیابی شواهد",L"ورود فایل",L"ثبت دستی منبع",L"رکوردهای پروژه",L"گراف پروژه",L"پروژه‌ها و ذخیره",L"مدل‌های هوش مصنوعی",L"تنظیمات"};
    const wchar_t* glyphs[]={L"⌂",L"◈",L"◷",L"▤",L"◇",L"⇧",L"+",L"▣",L"◉",L"▧",L"✦",L"⚙"};
    for(int i=0;i<12;i++){
        int y=122+i*31;RECT b{9,y,211,y+28};
        if(g_page==i)RoundPanel(dc,b,RGB(18,47,63),RGB(48,104,121));
        DrawTextBox(dc,glyphs[i],{b.left+8,b.top+1,b.left+36,b.bottom-1},i==g_page?C_CYAN:C_MUTED,g_fontBold,DT_CENTER|DT_VCENTER);
        DrawTextBox(dc,names[i],{b.left+43,b.top+1,b.right-8,b.bottom-1},i==g_page?C_TEXT:C_MUTED,g_fontSmall);
    }
    RECT sep{14,500,206,501};Fill(dc,sep,C_LINE);
    DrawTextBox(dc,L"پروژهٔ جاری",{18,504,202,522},C_DIM,g_fontSmall);
    DrawTextBox(dc,Number(g_importedRecords.size())+L" رکورد واردشده",{18,524,202,542},C_TEXT,g_fontSmall);
    DrawTextBox(dc,g_projectDirty?L"● ذخیره‌نشده":L"● ذخیره‌شده",{18,544,202,562},g_projectDirty?C_AMBER:C_GREEN,g_fontSmall);
    DrawTextBox(dc,L"unboxDevelopersClub",{14,g_height-55,206,g_height-34},C_CYAN,g_fontSmall,DT_CENTER|DT_VCENTER);
}
static void DrawHeader(HDC dc) {
    RECT top{0,0,g_width,58};Fill(dc,top,C_TOP);
    RECT logo{18,12,52,46};RoundPanel(dc,logo,RGB(20,54,71),RGB(59,134,151));
    DrawTextBox(dc,L"u/",logo,C_TEXT,g_fontBold,DT_CENTER|DT_VCENTER);
    DrawTextBox(dc,L"unboxDevelopersClub",{62,8,270,29},C_TEXT,g_fontBold,DT_LEFT|DT_VCENTER);
    DrawTextBox(dc,L"GLOBAL KNOWLEDGE ENGINE",{62,29,300,48},C_DIM,g_fontSmall,DT_LEFT|DT_VCENTER);
    DrawTextBox(dc,L"WORKSPACE  ·  NATIVE WINDOWS  ·  1.8.0",{g_width-420,12,g_width-35,40},C_MUTED,g_fontSmall,DT_LEFT|DT_VCENTER);
}
static void DrawPageTabs(HDC dc) {
    RECT bar{220,58,g_width,109};Fill(dc,bar,RGB(9,16,25));
    const std::pair<const wchar_t*,int> actions[]={{L"پروژهٔ جدید",90},{L"بازکردن",84},{L"ذخیره",78},{L"ورود داده",90},{L"خروجی",78},{L"تنظیمات",88}};
    int x=238;
    for(size_t i=0;i<6;i++){
        RECT b{x,68,x+actions[i].second,100};
        DrawButton(dc,b,actions[i].first,i==3);
        x+=actions[i].second+8;
    }
    DrawButton(dc,{g_width-122,68,g_width-16,100},L"راهنما",false);
    std::wstring project=g_currentProject.empty()?L"پروژهٔ جدید / ذخیره‌نشده":g_currentProject;
    RECT status{std::max(x+6,g_width-545),68,g_width-142,101};
    DrawTextBox(dc,project,status,C_DIM,g_fontSmall,DT_LEFT|DT_VCENTER|DT_END_ELLIPSIS);
}
static void DrawStatusBar(HDC dc) {
    RECT r{0,g_height-28,g_width,g_height};Fill(dc,r,RGB(7,12,18));
    DrawTextBox(dc,L"●  "+g_status,{12,r.top+2,500,r.bottom-2},C_GREEN,g_fontSmall,DT_LEFT|DT_VCENTER);
    DrawTextBox(dc,L"دادهٔ محلی  ·  منشأ داده فعال  ·  "+Number(GKE_NODE_COUNT)+L" گره",{g_width-470,r.top+2,g_width-12,r.bottom-2},C_DIM,g_fontSmall,DT_LEFT|DT_VCENTER);
}
static void Paint(HDC dc) {
    RECT full{0,0,g_width,g_height};Fill(dc,full,C_BG);
    DrawHeader(dc);DrawPageTabs(dc);DrawSidebar(dc);
    if(g_page==PAGE_HOME)DrawHomePage(dc);
    else if(g_page==PAGE_GRAPH)DrawGraphPage(dc);
    else if(g_page==PAGE_HISTORY)DrawHistoryPage(dc);
    else if(g_page==PAGE_SOURCES)DrawSourcesPage(dc);
    else if(g_page==PAGE_EVIDENCE)DrawEvidencePage(dc);
    else if(g_page==PAGE_IMPORT)DrawImportPage(dc);
    else if(g_page==PAGE_MANUAL)DrawManualEntryPage(dc);
    else if(g_page==PAGE_RECORDS)DrawRecordsPage(dc);
    else if(g_page==PAGE_PROJECT_GRAPH)DrawProjectGraphPage(dc);
    else if(g_page==PAGE_PROJECTS)DrawProjectsPage(dc);
    else if(g_page==PAGE_MODELS)DrawModelsPage(dc);
    else if(g_page==PAGE_SETTINGS)DrawSettingsPage(dc);
    DrawStatusBar(dc);
}

static std::wstring JsonEscape(const std::wstring& s) {
    std::wstring o=L"\"";
    for(wchar_t c:s){switch(c){case L'\"':o+=L"\\\"";break;case L'\\':o+=L"\\\\";break;case L'\n':o+=L"\\n";break;case L'\r':o+=L"\\r";break;case L'\t':o+=L"\\t";break;default:if(c<32){wchar_t b[8];swprintf(b,8,L"\\u%04x",static_cast<unsigned>(c));o+=b;}else o+=c;}}
    o+=L"\"";return o;
}
static std::wstring UrlEncode(const std::wstring& s) {
    std::string u=Utf8(s);std::wostringstream o;o<<std::hex<<std::uppercase;
    for(unsigned char c:u){if((c>='a'&&c<='z')||(c>='A'&&c<='Z')||(c>='0'&&c<='9')||c=='-'||c=='_'||c=='.'||c=='~')o<<static_cast<wchar_t>(c);else o<<L'%'<<std::setw(2)<<std::setfill(L'0')<<static_cast<int>(c);}
    return o.str();
}
static void AppendUtf8(std::string& out,unsigned int cp) {
    if(cp<=0x7F)out.push_back(static_cast<char>(cp));
    else if(cp<=0x7FF){out.push_back(static_cast<char>(0xC0|(cp>>6)));out.push_back(static_cast<char>(0x80|(cp&0x3F)));}
    else if(cp<=0xFFFF){out.push_back(static_cast<char>(0xE0|(cp>>12)));out.push_back(static_cast<char>(0x80|((cp>>6)&0x3F)));out.push_back(static_cast<char>(0x80|(cp&0x3F)));}
    else{out.push_back(static_cast<char>(0xF0|(cp>>18)));out.push_back(static_cast<char>(0x80|((cp>>12)&0x3F)));out.push_back(static_cast<char>(0x80|((cp>>6)&0x3F)));out.push_back(static_cast<char>(0x80|(cp&0x3F)));}
}
static unsigned int Hex4(const std::string& s,size_t p) {
    unsigned int value=0;
    for(size_t j=0;j<4;j++){char c=s[p+j];value<<=4;if(c>='0'&&c<='9')value|=c-'0';else if(c>='a'&&c<='f')value|=c-'a'+10;else if(c>='A'&&c<='F')value|=c-'A'+10;else return 0xFFFD;}
    return value;
}
static std::wstring ExtractJsonString(const std::string& raw,const std::string& key) {
    std::string needle="\""+key+"\"";size_t p=raw.find(needle);if(p==std::string::npos)return L"";
    p=raw.find(':',p+needle.size());if(p==std::string::npos)return L"";
    p=raw.find('"',p+1);if(p==std::string::npos)return L"";
    std::string out;bool esc=false;
    for(size_t i=p+1;i<raw.size();i++){
        char c=raw[i];
        if(esc){
            switch(c){
                case 'n':out+='\n';break;case 'r':out+='\r';break;case 't':out+='\t';break;case 'b':out+='\b';break;case 'f':out+='\f';break;
                case '"':out+='"';break;case '\\':out+='\\';break;case '/':out+='/';break;
                case 'u':{
                    if(i+4<raw.size()){
                        unsigned int cp=Hex4(raw,i+1);i+=4;
                        if(cp>=0xD800&&cp<=0xDBFF&&i+6<raw.size()&&raw[i+1]=='\\'&&raw[i+2]=='u'){
                            unsigned int low=Hex4(raw,i+3);
                            if(low>=0xDC00&&low<=0xDFFF){cp=0x10000+((cp-0xD800)<<10)+(low-0xDC00);i+=6;}
                        }
                        AppendUtf8(out,cp);
                    }else out+='?';
                    break;
                }
                default:out+=c;
            }
            esc=false;
        }else if(c=='\\')esc=true;
        else if(c=='"')break;
        else out+=c;
    }
    return U8(out.c_str());
}
static std::wstring ExtractJsonStringList(const std::string& raw,const std::string& key) {
    std::string needle="\""+key+"\"";size_t p=raw.find(needle);if(p==std::string::npos)return L"";
    p=raw.find(':',p+needle.size());if(p==std::string::npos)return L"";p++;
    while(p<raw.size()&&isspace(static_cast<unsigned char>(raw[p])))p++;
    if(p>=raw.size())return L"";
    if(raw[p]!='[')return ExtractJsonString(raw,key);
    p++;std::wstring result;
    while(p<raw.size()){
        while(p<raw.size()&&(isspace(static_cast<unsigned char>(raw[p]))||raw[p]==','))p++;
        if(p>=raw.size()||raw[p]==']')break;
        if(raw[p]=='"'){
            size_t start=p++;bool esc=false;
            for(;p<raw.size();p++){char c=raw[p];if(esc)esc=false;else if(c=='\\')esc=true;else if(c=='"'){p++;break;}}
            std::string wrapper="{\"value\":"+raw.substr(start,p-start)+"}";
            std::wstring value=ExtractJsonString(wrapper,"value");if(!value.empty()){if(!result.empty())result+=L"; ";result+=value;}
        }else{
            while(p<raw.size()&&raw[p]!=','&&raw[p]!=']')p++;
        }
    }
    return result;
}
// GKE first-time-user workflow: file dialogs, project persistence, import/export.
static std::wstring Lower(std::wstring s) {
    std::transform(s.begin(),s.end(),s.begin(),towlower);
    return s;
}
static std::wstring ExtensionOf(const std::wstring& path) {
    size_t slash=path.find_last_of(L"\\/");
    size_t dot=path.find_last_of(L'.');
    if(dot==std::wstring::npos||(slash!=std::wstring::npos&&dot<slash))return L"";
    return Lower(path.substr(dot));
}
static std::wstring OpenDialog(const wchar_t* title,const wchar_t* filter,const wchar_t* initial=nullptr) {
    wchar_t file[MAX_PATH*4]{};
    if(initial)wcsncpy(file,initial,_countof(file)-1);
    OPENFILENAMEW ofn{};ofn.lStructSize=sizeof(ofn);ofn.hwndOwner=g_hwnd;ofn.lpstrFilter=filter;
    ofn.lpstrFile=file;ofn.nMaxFile=_countof(file);ofn.lpstrTitle=title;
    ofn.Flags=OFN_EXPLORER|OFN_FILEMUSTEXIST|OFN_PATHMUSTEXIST|OFN_HIDEREADONLY;
    return GetOpenFileNameW(&ofn)?std::wstring(file):L"";
}
static std::wstring SaveDialog(const wchar_t* title,const wchar_t* filter,const wchar_t* ext,const wchar_t* initial=nullptr,const wchar_t* autoExtensions=nullptr) {
    wchar_t file[MAX_PATH*4]{};
    if(initial)wcsncpy(file,initial,_countof(file)-1);
    bool automatic=ext&&wcscmp(ext,L"auto")==0;
    OPENFILENAMEW ofn{};ofn.lStructSize=sizeof(ofn);ofn.hwndOwner=g_hwnd;ofn.lpstrFilter=filter;
    ofn.lpstrFile=file;ofn.nMaxFile=_countof(file);ofn.lpstrTitle=title;ofn.lpstrDefExt=automatic?nullptr:ext;
    ofn.Flags=OFN_EXPLORER|OFN_PATHMUSTEXIST|OFN_OVERWRITEPROMPT|OFN_HIDEREADONLY;
    if(!GetSaveFileNameW(&ofn))return L"";
    std::wstring result=file;
    if(automatic&&ExtensionOf(result).empty()){
        std::vector<std::wstring> exts;std::wstring list=autoExtensions?autoExtensions:L"csv";std::wistringstream in(list);std::wstring e;
        while(std::getline(in,e,L';'))exts.push_back(Trim(e));
        size_t ix=ofn.nFilterIndex?ofn.nFilterIndex-1:0;
        if(ix>=exts.size())ix=0;
        result+=L"."+(exts.empty()?L"csv":exts[ix]);
    }
    return result;
}
static bool ReadTextFile(const std::wstring& path,std::wstring& out,std::wstring& error) {
    HANDLE f=CreateFileW(path.c_str(),GENERIC_READ,FILE_SHARE_READ,nullptr,OPEN_EXISTING,FILE_ATTRIBUTE_NORMAL,nullptr);
    if(f==INVALID_HANDLE_VALUE){error=L"فایل باز نشد.";return false;}
    LARGE_INTEGER size{};if(!GetFileSizeEx(f,&size)||size.QuadPart<0||size.QuadPart>200LL*1024*1024){CloseHandle(f);error=L"اندازهٔ فایل نامعتبر یا بیش از ۲۰۰ مگابایت است.";return false;}
    std::string bytes(static_cast<size_t>(size.QuadPart),'\0');DWORD got=0;
    bool ok=ReadFile(f,bytes.empty()?nullptr:&bytes[0],static_cast<DWORD>(bytes.size()),&got,nullptr)!=0;CloseHandle(f);
    if(!ok||got!=bytes.size()){error=L"خواندن کامل فایل ناموفق بود.";return false;}
    if(bytes.size()>=2&&static_cast<unsigned char>(bytes[0])==0xFF&&static_cast<unsigned char>(bytes[1])==0xFE){
        out.assign(reinterpret_cast<const wchar_t*>(bytes.data()+2),(bytes.size()-2)/sizeof(wchar_t));return true;
    }
    if(bytes.size()>=3&&static_cast<unsigned char>(bytes[0])==0xEF&&static_cast<unsigned char>(bytes[1])==0xBB&&static_cast<unsigned char>(bytes[2])==0xBF)bytes.erase(0,3);
    int n=MultiByteToWideChar(CP_UTF8,MB_ERR_INVALID_CHARS,bytes.data(),static_cast<int>(bytes.size()),nullptr,0);
    if(n>0){out.assign(static_cast<size_t>(n),L'\0');MultiByteToWideChar(CP_UTF8,MB_ERR_INVALID_CHARS,bytes.data(),static_cast<int>(bytes.size()),&out[0],n);return true;}
    // For old ANSI exports, fall back to the Windows active code page.
    n=MultiByteToWideChar(CP_ACP,0,bytes.data(),static_cast<int>(bytes.size()),nullptr,0);
    if(n<=0){error=L"کدگذاری فایل شناسایی نشد؛ UTF-8، UTF-16 یا ANSI را بررسی کنید.";return false;}
    out.assign(static_cast<size_t>(n),L'\0');MultiByteToWideChar(CP_ACP,0,bytes.data(),static_cast<int>(bytes.size()),&out[0],n);return true;
}
static bool WriteTextFile(const std::wstring& path,const std::wstring& text,std::wstring& error,bool bom) {
    std::string raw=Utf8(text);
    HANDLE f=CreateFileW(path.c_str(),GENERIC_WRITE,0,nullptr,CREATE_ALWAYS,FILE_ATTRIBUTE_NORMAL,nullptr);
    if(f==INVALID_HANDLE_VALUE){error=L"ساخت فایل خروجی ناموفق بود.";return false;}
    DWORD written=0;bool ok=true;
    if(bom){const BYTE mark[]={0xEF,0xBB,0xBF};ok=WriteFile(f,mark,3,&written,nullptr)!=0&&written==3;}
    if(ok&&!raw.empty())ok=WriteFile(f,raw.data(),static_cast<DWORD>(raw.size()),&written,nullptr)!=0&&written==raw.size();
    FlushFileBuffers(f);CloseHandle(f);
    if(!ok){error=L"نوشتن کامل فایل خروجی ناموفق بود.";return false;}
    return true;
}
static std::vector<std::vector<std::wstring>> ParseDelimited(const std::wstring& text,wchar_t delimiter) {
    std::vector<std::vector<std::wstring>> rows;std::vector<std::wstring> row;std::wstring field;bool quoted=false;
    for(size_t i=0;i<text.size();i++){
        wchar_t c=text[i];
        if(quoted){
            if(c==L'"'&&i+1<text.size()&&text[i+1]==L'"'){field+=L'"';i++;}
            else if(c==L'"')quoted=false;
            else field+=c;
        }else if(c==L'"'&&field.empty())quoted=true;
        else if(c==delimiter){row.push_back(field);field.clear();}
        else if(c==L'\n'||c==L'\r'){
            if(c==L'\r'&&i+1<text.size()&&text[i+1]==L'\n')i++;
            row.push_back(field);field.clear();
            bool blank=row.size()==1&&Trim(row[0]).empty();
            if(!blank)rows.push_back(row);
            row.clear();
        }else field+=c;
    }
    if(!field.empty()||!row.empty()){row.push_back(field);rows.push_back(row);}
    return rows;
}
static std::wstring HeaderKey(std::wstring s) {
    s=Lower(Trim(s));
    std::wstring out;for(wchar_t c:s)if(iswalnum(c))out+=c;
    return out;
}
static std::wstring Column(const std::vector<std::wstring>& row,const std::map<std::wstring,size_t>& ix,std::initializer_list<const wchar_t*> names) {
    for(auto name:names){auto it=ix.find(HeaderKey(name));if(it!=ix.end()&&it->second<row.size())return Trim(row[it->second]);}
    return L"";
}
static std::wstring StripBracesOrQuotes(std::wstring s) {
    s=Trim(s);
    if(s.size()>=2&&((s.front()==L'{'&&s.back()==L'}')||(s.front()==L'"'&&s.back()==L'"')))s=s.substr(1,s.size()-2);
    return Trim(s);
}
static std::wstring BibField(const std::wstring& block,const std::wstring& field) {
    std::wstring low=Lower(block),needle=Lower(field);size_t p=0;
    while((p=low.find(needle,p))!=std::wstring::npos){
        bool left=(p==0)||!(iswalnum(low[p-1])||low[p-1]==L'_');
        size_t q=p+needle.size();while(q<low.size()&&iswspace(low[q]))q++;
        if(left&&q<low.size()&&low[q]==L'='){
            q++;while(q<block.size()&&iswspace(block[q]))q++;
            if(q>=block.size())return L"";
            if(block[q]==L'{'||block[q]==L'"'){
                wchar_t open=block[q],close=open==L'{'?L'}':L'"';int depth=0;bool esc=false;size_t a=++q;
                for(;q<block.size();q++){wchar_t c=block[q];if(open==L'{'&&c==L'{'&&!esc)depth++;else if(c==close){if(open==L'{'&&depth>0)depth--;else break;}if(c==L'\\'&&!esc)esc=true;else esc=false;}
                return Trim(block.substr(a,q-a));
            }
            size_t e=block.find_first_of(L",\r\n",q);return Trim(block.substr(q,e==std::wstring::npos?e:e-q));
        }
        p=q;
    }
    return L"";
}
static int ExtractYear(const std::wstring& s) {
    for(size_t i=0;i<s.size();i++)if(iswdigit(s[i])){
        size_t j=i;while(j<s.size()&&iswdigit(s[j]))j++;
        if(j-i>=3&&j-i<=4)return _wtoi(s.substr(i,j-i).c_str());
    }
    return 0;
}
static std::wstring ExtractScalar(const std::string& raw,const std::string& key) {
    std::string needle="\""+key+"\"";size_t p=raw.find(needle);if(p==std::string::npos)return L"";
    p=raw.find(':',p+needle.size());if(p==std::string::npos)return L"";p++;
    while(p<raw.size()&&isspace(static_cast<unsigned char>(raw[p])))p++;
    if(p>=raw.size())return L"";
    if(raw[p]=='"')return ExtractJsonString(raw,key);
    size_t q=p;while(q<raw.size()&&raw[q]!=','&&raw[q]!='}'&&raw[q]!=']')q++;
    std::string v=raw.substr(p,q-p);while(!v.empty()&&isspace(static_cast<unsigned char>(v.back())))v.pop_back();
    return U8(v.c_str());
}
static std::vector<std::string> SplitJsonObjects(const std::string& raw) {
    std::vector<std::string> objects;std::vector<size_t> starts;bool inString=false,escape=false;
    for(size_t i=0;i<raw.size();i++){
        char c=raw[i];
        if(inString){if(escape)escape=false;else if(c=='\\')escape=true;else if(c=='"')inString=false;continue;}
        if(c=='"'){inString=true;continue;}
        if(c=='{')starts.push_back(i);
        else if(c=='}'&&!starts.empty()){
            size_t begin=starts.back();starts.pop_back();
            objects.push_back(raw.substr(begin,i-begin+1));
        }
    }
    return objects;
}
static ImportedRecord ParseJsonRecord(const std::string& raw) {
    ImportedRecord x;
    x.id=ExtractJsonString(raw,"id");if(x.id.empty())x.id=ExtractJsonString(raw,"work_id");
    x.title=ExtractJsonString(raw,"title");x.authors=ExtractJsonStringList(raw,"authors");if(x.authors.empty())x.authors=ExtractJsonStringList(raw,"author");
    x.year=ExtractScalar(raw,"year");if(x.year.empty())x.year=ExtractScalar(raw,"publication_year");
    x.doi=ExtractJsonString(raw,"doi");x.url=ExtractJsonString(raw,"url");x.abstractText=ExtractJsonString(raw,"abstract");
    x.type=ExtractJsonString(raw,"type");x.keywords=ExtractJsonStringList(raw,"keywords");x.language=ExtractJsonString(raw,"language");
    return x;
}
static std::wstring RecordKey(const ImportedRecord& r) {
    if(!Trim(r.doi).empty()){
        std::wstring doi=Lower(Trim(r.doi));
        if(doi.find(L"https://doi.org/")==0)doi=doi.substr(16);
        else if(doi.find(L"http://doi.org/")==0)doi=doi.substr(15);
        return L"doi:"+doi;
    }
    std::wstring title=Lower(Trim(r.title));std::wstring normalized;
    for(wchar_t c:title)if(!iswspace(c)&&c!=L'-'&&c!=L'_'&&c!=L'.'&&c!=L','&&c!=L':'&&c!=L';')normalized+=c;
    if(normalized.empty())return L"";
    return L"title:"+normalized+L"|"+Trim(r.year);
}
static size_t MergeImported(std::vector<ImportedRecord>& incoming,size_t& skipped,size_t& duplicates) {
    std::set<std::wstring> known;
    for(const auto&old:g_importedRecords){std::wstring key=RecordKey(old);if(!key.empty())known.insert(key);}
    size_t added=0;skipped=0;duplicates=0;
    for(auto&r:incoming){
        r.title=Trim(r.title);r.doi=Trim(r.doi);
        if(r.title.empty()){skipped++;continue;}
        std::wstring key=RecordKey(r);
        if(!key.empty()&&!known.insert(key).second){duplicates++;continue;}
        if(r.id.empty())r.id=L"import-"+std::to_wstring(g_importedRecords.size()+1);
        if(r.source.empty())r.source=g_lastImportPath;
        g_importedRecords.push_back(std::move(r));added++;
    }
    return added;
}
static bool ParseImport(const std::wstring& path,std::vector<ImportedRecord>& out,std::wstring& error) {
    std::wstring text;if(!ReadTextFile(path,text,error))return false;
    std::wstring ext=ExtensionOf(path);
    if(ext==L".csv"||ext==L".tsv"){
        wchar_t delimiter=ext==L".tsv"?L'\t':L',';
        if(ext==L".csv"){size_t eol=text.find_first_of(L"\r\n");std::wstring first=text.substr(0,eol);if(std::count(first.begin(),first.end(),L';')>std::count(first.begin(),first.end(),L','))delimiter=L';';}
        auto rows=ParseDelimited(text,delimiter);
        if(rows.size()<2){error=L"فایل جدول باید ردیف عنوان ستون و دست‌کم یک ردیف داده داشته باشد.";return false;}
        std::map<std::wstring,size_t> ix;for(size_t i=0;i<rows[0].size();i++)ix[HeaderKey(rows[0][i])]=i;
        for(size_t i=1;i<rows.size();i++){auto&r=rows[i];ImportedRecord x;
            x.id=Column(r,ix,{L"id",L"record_id",L"work_id"});x.title=Column(r,ix,{L"title",L"name",L"عنوان"});
            x.authors=Column(r,ix,{L"authors",L"author",L"creators",L"نویسندگان"});x.year=Column(r,ix,{L"year",L"publication_year",L"date",L"سال"});
            x.doi=Column(r,ix,{L"doi",L"identifier"});x.url=Column(r,ix,{L"url",L"link",L"landing_page_url"});
            x.abstractText=Column(r,ix,{L"abstract",L"summary",L"description"});x.type=Column(r,ix,{L"type",L"document_type"});
            x.keywords=Column(r,ix,{L"keywords",L"subjects",L"topics",L"tags"});x.language=Column(r,ix,{L"language",L"lang"});
            if(!x.title.empty())out.push_back(std::move(x));
        }
    }else if(ext==L".ris"){
        ImportedRecord x;std::wistringstream in(text);std::wstring line;
        auto finish=[&](){if(!x.title.empty())out.push_back(x);x=ImportedRecord{};};
        while(std::getline(in,line)){
            if(line.size()<6)continue;
            std::wstring tag=Trim(line.substr(0,2)),value=Trim(line.substr(6));
            if(tag==L"TY"&&!x.title.empty())finish();
            else if(tag==L"TI"||tag==L"T1")x.title+=(x.title.empty()?L"":L" ")+value;
            else if(tag==L"AU"||tag==L"A1")x.authors+=(x.authors.empty()?L"":L"; ")+value;
            else if(tag==L"PY"||tag==L"Y1")x.year=value;
            else if(tag==L"DO")x.doi=value;
            else if(tag==L"UR")x.url=value;
            else if(tag==L"AB"||tag==L"N2")x.abstractText+=(x.abstractText.empty()?L"":L"\n")+value;
            else if(tag==L"KW")x.keywords+=(x.keywords.empty()?L"":L"; ")+value;
            else if(tag==L"LA")x.language=value;
            else if(tag==L"ER")finish();
        }finish();
    }else if(ext==L".bib"||ext==L".bibtex"){
        size_t p=0;
        while((p=text.find(L'@',p))!=std::wstring::npos){
            size_t next=text.find(L'@',p+1);std::wstring block=text.substr(p,next==std::wstring::npos?next:next-p);
            size_t open=block.find(L'{');if(open!=std::wstring::npos){
                ImportedRecord x;x.type=block.substr(1,block.find_first_of(L"{(",1)-1);
                size_t comma=block.find(L',',open);if(comma!=std::wstring::npos) x.id=Trim(block.substr(open+1,comma-open-1));
                x.title=BibField(block,L"title");x.authors=BibField(block,L"author");x.year=BibField(block,L"year");
                x.doi=BibField(block,L"doi");x.url=BibField(block,L"url");x.abstractText=BibField(block,L"abstract");
                x.keywords=BibField(block,L"keywords");if(!x.title.empty())out.push_back(std::move(x));
            }
            if(next==std::wstring::npos)break;p=next;
        }
    }else if(ext==L".json"||ext==L".jsonl"||ext==L".ndjson"){
        std::string raw=Utf8(text);
        if(ext==L".json"){
            auto objects=SplitJsonObjects(raw);
            for(const auto&object:objects){auto x=ParseJsonRecord(object);if(!x.title.empty())out.push_back(std::move(x));}
        }else{
            std::wistringstream in(text);std::wstring line;
            while(std::getline(in,line)){line=Trim(line);if(line.empty())continue;auto x=ParseJsonRecord(Utf8(line));if(!x.title.empty())out.push_back(std::move(x));}
        }
    }else if(ext==L".txt"){
        std::wistringstream in(text);std::wstring line;size_t i=0;
        while(std::getline(in,line)){line=Trim(line);if(line.empty())continue;ImportedRecord x;x.id=L"line-"+std::to_wstring(++i);x.title=line;x.type=L"note";out.push_back(std::move(x));}
    }else{
        error=L"این فرمت پشتیبانی نمی‌شود. فرمت‌های ورودی: CSV، TSV، JSON، RIS، BibTeX، JSONL و TXT.";return false;
    }
    if(out.empty()){error=L"هیچ رکورد معتبر دارای عنوان پیدا نشد. سرستون‌ها یا قالب فایل را بررسی کنید.";return false;}
    return true;
}
static std::wstring CsvCell(const std::wstring& s,wchar_t delimiter) {
    std::wstring v=s;bool q=v.find(delimiter)!=std::wstring::npos||v.find(L'"')!=std::wstring::npos||v.find(L'\n')!=std::wstring::npos||v.find(L'\r')!=std::wstring::npos;
    size_t p=0;while((p=v.find(L'"',p))!=std::wstring::npos){v.insert(p,L"\"");p+=2;}
    return q?L"\""+v+L"\"":v;
}
static std::wstring JsonField(const std::wstring& key,const std::wstring& value) {
    return JsonEscape(key)+L":"+JsonEscape(value);
}
static std::wstring ExportRecordCsv(const std::vector<ImportedRecord>& records,wchar_t delimiter=L',') {
    std::wostringstream o;const wchar_t* headers[]={L"id",L"title",L"authors",L"year",L"doi",L"url",L"abstract",L"type",L"keywords",L"language",L"source"};
    for(int i=0;i<11;i++){if(i)o<<delimiter;o<<CsvCell(headers[i],delimiter);}o<<L"\r\n";
    for(auto&r:records){const std::wstring* v[]={&r.id,&r.title,&r.authors,&r.year,&r.doi,&r.url,&r.abstractText,&r.type,&r.keywords,&r.language,&r.source};
        for(int i=0;i<11;i++){if(i)o<<delimiter;o<<CsvCell(*v[i],delimiter);}o<<L"\r\n";}
    return o.str();
}
static std::wstring ExportRecordJsonl(const std::vector<ImportedRecord>& records) {
    std::wostringstream o;
    for(auto&r:records)o<<L"{"<<JsonField(L"id",r.id)<<L","<<JsonField(L"title",r.title)<<L","<<JsonField(L"authors",r.authors)<<L","<<JsonField(L"year",r.year)<<L","<<JsonField(L"doi",r.doi)<<L","<<JsonField(L"url",r.url)<<L","<<JsonField(L"abstract",r.abstractText)<<L","<<JsonField(L"type",r.type)<<L","<<JsonField(L"keywords",r.keywords)<<L","<<JsonField(L"language",r.language)<<L","<<JsonField(L"source",r.source)<<L"}\n";
    return o.str();
}
static std::wstring ExportRecordJson(const std::vector<ImportedRecord>& records) {
    std::wostringstream o;o<<L"[\n";
    for(size_t i=0;i<records.size();i++){const auto&r=records[i];
        o<<L"  {"<<JsonField(L"id",r.id)<<L","<<JsonField(L"title",r.title)<<L","<<JsonField(L"authors",r.authors)<<L","<<JsonField(L"year",r.year)<<L","<<JsonField(L"doi",r.doi)<<L","<<JsonField(L"url",r.url)<<L","<<JsonField(L"abstract",r.abstractText)<<L","<<JsonField(L"type",r.type)<<L","<<JsonField(L"keywords",r.keywords)<<L","<<JsonField(L"language",r.language)<<L","<<JsonField(L"source",r.source)<<L"}";
        if(i+1<records.size())o<<L",";o<<L"\n";
    }
    o<<L"]\n";return o.str();
}
static std::wstring OneLine(std::wstring s) {for(auto&c:s)if(c==L'\r'||c==L'\n')c=L' ';return s;}
static std::wstring ExportRecordRis(const std::vector<ImportedRecord>& records) {
    std::wostringstream o;
    for(auto&r:records){o<<L"TY  - "<<(Lower(r.type).find(L"book")!=std::wstring::npos?L"BOOK":L"JOUR")<<L"\n";
        if(!r.title.empty())o<<L"TI  - "<<OneLine(r.title)<<L"\n";if(!r.authors.empty()){std::wistringstream a(r.authors);std::wstring part;while(std::getline(a,part,L';'))o<<L"AU  - "<<Trim(part)<<L"\n";}
        if(!r.year.empty())o<<L"PY  - "<<r.year<<L"\n";if(!r.doi.empty())o<<L"DO  - "<<r.doi<<L"\n";if(!r.url.empty())o<<L"UR  - "<<r.url<<L"\n";
        if(!r.abstractText.empty())o<<L"AB  - "<<OneLine(r.abstractText)<<L"\n";if(!r.keywords.empty()){std::wistringstream k(r.keywords);std::wstring part;while(std::getline(k,part,L';'))o<<L"KW  - "<<Trim(part)<<L"\n";}
        o<<L"ER  - \n\n";
    }return o.str();
}
static std::wstring BibQuote(const std::wstring& s) {std::wstring o=s;size_t p=0;while((p=o.find(L'}',p))!=std::wstring::npos){o.insert(p,1,L'\\');p+=2;}return L"{"+o+L"}";}
static std::wstring ExportRecordBib(const std::vector<ImportedRecord>& records) {
    std::wostringstream o;size_t n=0;
    for(auto&r:records){std::wstring key=r.id.empty()?L"gke"+std::to_wstring(++n):HeaderKey(r.id);if(key.empty())key=L"gke"+std::to_wstring(++n);
        o<<(Lower(r.type).find(L"book")!=std::wstring::npos?L"@book":L"@article")<<L"{"<<key<<L",\n";
        if(!r.title.empty())o<<L"  title = "<<BibQuote(r.title)<<L",\n";if(!r.authors.empty())o<<L"  author = "<<BibQuote(r.authors)<<L",\n";
        if(!r.year.empty())o<<L"  year = "<<BibQuote(r.year)<<L",\n";if(!r.doi.empty())o<<L"  doi = "<<BibQuote(r.doi)<<L",\n";if(!r.url.empty())o<<L"  url = "<<BibQuote(r.url)<<L",\n";
        if(!r.abstractText.empty())o<<L"  abstract = "<<BibQuote(r.abstractText)<<L",\n";o<<L"}\n\n";
    }return o.str();
}
static bool SaveProjectFile(const std::wstring& path,std::wstring& error,bool makeCurrent=true) {
    std::wostringstream o;o<<L"GKE_PROJECT\t1\n";
    o<<L"TITLE\t"<<EscapeField(path)<<L"\n";
    o<<L"RECORD_COUNT\t"<<g_importedRecords.size()<<L"\n";
    for(const auto&r:g_importedRecords)o<<L"RECORD\t"<<EscapeField(r.id)<<L"\t"<<EscapeField(r.title)<<L"\t"<<EscapeField(r.authors)<<L"\t"<<EscapeField(r.year)<<L"\t"<<EscapeField(r.doi)<<L"\t"<<EscapeField(r.url)<<L"\t"<<EscapeField(r.abstractText)<<L"\t"<<EscapeField(r.type)<<L"\t"<<EscapeField(r.keywords)<<L"\t"<<EscapeField(r.language)<<L"\t"<<EscapeField(r.source)<<L"\n";
    std::wstring temporary=path+L".tmp";
    if(!WriteTextFile(temporary,o.str(),error))return false;
    if(!MoveFileExW(temporary.c_str(),path.c_str(),MOVEFILE_REPLACE_EXISTING|MOVEFILE_WRITE_THROUGH)){
        DeleteFileW(temporary.c_str());error=L"جایگزینی امن فایل پروژه ناموفق بود.";return false;
    }
    if(makeCurrent){g_projectDirty=false;g_currentProject=path;g_config.lastProject=path;SaveConfig();DeleteFileW((AppFolder()+L"\\AutoSave.gkeproj").c_str());SetStatus(L"پروژه ذخیره شد: "+path);}
    else {g_projectDirty=true;SetStatus(L"نسخهٔ بازیابی خودکار پروژه ذخیره شد.");}
    return true;
}
static bool SaveProject() {
    std::wstring path=g_currentProject;
    if(path.empty())path=SaveDialog(L"ذخیرهٔ پروژهٔ GKE",L"GKE project (*.gkeproj)\0*.gkeproj\0All files (*.*)\0*.*\0\0",L"gkeproj",L"Research-Project.gkeproj");
    if(path.empty())return false;
    if(ExtensionOf(path)!=L".gkeproj")path+=L".gkeproj";
    std::wstring error;if(!SaveProjectFile(path,error)){MessageBoxW(g_hwnd,error.c_str(),L"ذخیرهٔ پروژه",MB_OK|MB_ICONERROR);return false;}
    return true;
}
static bool SaveProjectAs() {
    std::wstring path=SaveDialog(L"ذخیرهٔ پروژه با نام جدید",L"GKE project (*.gkeproj)\0*.gkeproj\0All files (*.*)\0*.*\0\0",L"gkeproj",L"Research-Project.gkeproj");
    if(path.empty())return false;if(ExtensionOf(path)!=L".gkeproj")path+=L".gkeproj";
    std::wstring error;if(!SaveProjectFile(path,error)){MessageBoxW(g_hwnd,error.c_str(),L"ذخیرهٔ پروژه",MB_OK|MB_ICONERROR);return false;}return true;
}
static bool LoadProjectFile(const std::wstring& path,std::wstring& error) {
    std::wstring text;if(!ReadTextFile(path,text,error))return false;
    std::wistringstream in(text);std::wstring line;if(!std::getline(in,line)||line!=L"GKE_PROJECT\t1"){error=L"فایل انتخاب‌شده پروژهٔ معتبر GKE نیست.";return false;}
    std::vector<ImportedRecord> records;
    while(std::getline(in,line)){auto f=SplitTabs(line);if(f.size()>=12&&f[0]==L"RECORD"){ImportedRecord r;r.id=f[1];r.title=f[2];r.authors=f[3];r.year=f[4];r.doi=f[5];r.url=f[6];r.abstractText=f[7];r.type=f[8];r.keywords=f[9];r.language=f[10];r.source=f[11];if(!r.title.empty())records.push_back(std::move(r));}}
    g_importedRecords=std::move(records);g_selectedRecord=g_importedRecords.empty()?-1:0;g_recordOffset=0;MarkProjectGraphStale();g_currentProject=path;g_projectDirty=false;g_config.lastProject=path;SaveConfig();
    g_importReport=L"پروژه بارگذاری شد؛ "+Number(g_importedRecords.size())+L" رکورد در دسترس است.";
    if(g_hwnd)SetText(IDC_IMPORT_NOTES,g_importReport);
    SetStatus(L"پروژه باز شد.");return true;
}
static bool ConfirmPendingChanges(bool closing=false) {
    if(!g_projectDirty)return true;
    if(closing&&!g_config.confirmClose&&g_config.autoSave)return AutoSaveProject();
    int r=MessageBoxW(g_hwnd,L"تغییرات ذخیره‌نشده وجود دارد. آیا پروژه را ذخیره می‌کنید؟",L"ذخیرهٔ تغییرات",MB_YESNOCANCEL|MB_ICONQUESTION|MB_RTLREADING);
    if(r==IDCANCEL)return false;
    if(r==IDYES)return SaveProject();
    g_projectDirty=false;DeleteFileW((AppFolder()+L"\\AutoSave.gkeproj").c_str());return true;
}
static void NewProject() {
    if(!ConfirmPendingChanges())return;
    g_importedRecords.clear();g_selectedRecord=-1;g_recordOffset=0;MarkProjectGraphStale();g_currentProject=L"";g_projectDirty=false;g_config.lastProject=L"";DeleteFileW((AppFolder()+L"\\AutoSave.gkeproj").c_str());SaveConfig();g_importReport=L"پروژهٔ تازه آماده است؛ می‌توانید داده وارد کنید.";
    SetStatus(L"پروژهٔ تازه ایجاد شد.");ChangePage(PAGE_HOME);
}
static void OpenProject() {
    if(!ConfirmPendingChanges())return;
    std::wstring path=OpenDialog(L"بازکردن پروژهٔ GKE",L"GKE project (*.gkeproj)\0*.gkeproj\0All files (*.*)\0*.*\0\0");
    if(path.empty())return;
    std::wstring error;if(!LoadProjectFile(path,error))MessageBoxW(g_hwnd,error.c_str(),L"بازکردن پروژه",MB_OK|MB_ICONERROR);
    else {DeleteFileW((AppFolder()+L"\\AutoSave.gkeproj").c_str());ChangePage(PAGE_HOME);}
}
static bool AutoSaveProject() {
    if(!g_config.autoSave||!g_projectDirty)return true;
    std::wstring path=g_currentProject.empty()?AppFolder()+L"\\AutoSave.gkeproj":g_currentProject;
    std::wstring error;bool ok=SaveProjectFile(path,error,!g_currentProject.empty());
    if(!ok){SetStatus(L"ذخیرهٔ خودکار انجام نشد: "+error);return false;}
    return true;
}
static void ImportData() {
    const wchar_t* filter=L"Supported data (*.csv;*.tsv;*.json;*.ris;*.bib;*.jsonl;*.ndjson;*.txt)\0*.csv;*.tsv;*.json;*.ris;*.bib;*.jsonl;*.ndjson;*.txt\0CSV (*.csv)\0*.csv\0RIS (*.ris)\0*.ris\0BibTeX (*.bib)\0*.bib\0JSON Lines (*.jsonl)\0*.jsonl\0Tab separated (*.tsv)\0*.tsv\0Text (*.txt)\0*.txt\0All files (*.*)\0*.*\0\0";
    std::wstring path=OpenDialog(L"ورود داده به پروژهٔ GKE",filter);if(path.empty())return;
    std::vector<ImportedRecord> incoming;std::wstring error;
    if(!ParseImport(path,incoming,error)){MessageBoxW(g_hwnd,error.c_str(),L"ورود داده",MB_OK|MB_ICONWARNING|MB_RTLREADING);return;}
    g_lastImportPath=path;size_t skipped=0,duplicates=0;size_t added=MergeImported(incoming,skipped,duplicates);
    g_lastImportAdded=added;g_lastImportSkipped=skipped;g_lastImportDuplicates=duplicates;
    g_importReport=L"فایل: "+path+L"\nرکورد جدید: "+Number(added)+L"  ·  تکراری: "+Number(duplicates)+L"  ·  بدون عنوان/ردشده: "+Number(skipped)+L"\nکل رکوردهای پروژه: "+Number(g_importedRecords.size());
    if(added){g_projectDirty=true;AutoSaveProject();}
    SetStatus(L"ورود داده پایان یافت.");ChangePage(PAGE_IMPORT);
}
static bool ExportRecordsTo(const std::wstring& path,const std::vector<ImportedRecord>& records,std::wstring& error) {
    std::wstring ext=ExtensionOf(path),content;
    if(ext==L".csv")content=ExportRecordCsv(records,L',');
    else if(ext==L".json")content=ExportRecordJson(records);
    else if(ext==L".tsv")content=ExportRecordCsv(records,L'\t');
    else if(ext==L".jsonl"||ext==L".ndjson")content=ExportRecordJsonl(records);
    else if(ext==L".ris")content=ExportRecordRis(records);
    else if(ext==L".bib"||ext==L".bibtex")content=ExportRecordBib(records);
    else{error=L"فرمت خروجی پشتیبانی نمی‌شود. CSV، TSV، JSON، JSONL، RIS و BibTeX در دسترس‌اند.";return false;}
    return WriteTextFile(path,content,error);
}
static void ExportGraph(const std::wstring& path,std::wstring& error) {
    std::wstring ext=ExtensionOf(path);std::wostringstream o;
    if(ext==L".json"){
        o<<L"{\n  \"nodes\": [\n";
        for(int i=0;i<GKE_NODE_COUNT;i++){
            auto&n=GKE_NODES[i];o<<L"    {\"id\":"<<JsonEscape(U8(n.id))<<L",\"label\":"<<JsonEscape(U8(n.label))<<L",\"documents\":"<<n.documents<<L",\"prevalence_pct\":"<<n.prevalence<<L",\"source_count\":"<<n.sourceCount<<L"}";
            if(i+1<GKE_NODE_COUNT)o<<L",";o<<L"\n";
        }
        o<<L"  ],\n  \"edges\": [\n";
        for(int i=0;i<GKE_EDGE_COUNT;i++){
            auto&e=GKE_EDGES[i];o<<L"    {\"source\":"<<JsonEscape(U8(GKE_NODES[e.a].id))<<L",\"target\":"<<JsonEscape(U8(GKE_NODES[e.b].id))<<L",\"documents\":"<<e.documents<<L",\"jaccard\":"<<e.jaccard<<L"}";
            if(i+1<GKE_EDGE_COUNT)o<<L",";o<<L"\n";
        }
        o<<L"  ]\n}\n";
    }else if(ext==L".jsonl"||ext==L".ndjson"){
        for(int i=0;i<GKE_NODE_COUNT;i++)o<<L"{\"record_type\":\"node\",\"id\":"<<JsonEscape(U8(GKE_NODES[i].id))<<L",\"label\":"<<JsonEscape(U8(GKE_NODES[i].label))<<L",\"documents\":"<<GKE_NODES[i].documents<<L",\"prevalence_pct\":"<<GKE_NODES[i].prevalence<<L",\"source_count\":"<<GKE_NODES[i].sourceCount<<L"}\n";
        for(int i=0;i<GKE_EDGE_COUNT;i++){auto&e=GKE_EDGES[i];o<<L"{\"record_type\":\"edge\",\"source\":"<<JsonEscape(U8(GKE_NODES[e.a].id))<<L",\"target\":"<<JsonEscape(U8(GKE_NODES[e.b].id))<<L",\"documents\":"<<e.documents<<L",\"jaccard\":"<<e.jaccard<<L"}\n";}
    }else{
        wchar_t d=ext==L".tsv"?L'\t':L',';
        o<<L"record_type"<<d<<L"id"<<d<<L"source"<<d<<L"target"<<d<<L"label"<<d<<L"documents"<<d<<L"prevalence_pct"<<d<<L"source_count"<<d<<L"jaccard\r\n";
        for(int i=0;i<GKE_NODE_COUNT;i++){o<<L"node"<<d<<CsvCell(U8(GKE_NODES[i].id),d)<<d<<d<<d<<CsvCell(U8(GKE_NODES[i].label),d)<<d<<GKE_NODES[i].documents<<d<<GKE_NODES[i].prevalence<<d<<GKE_NODES[i].sourceCount<<d<<L"\r\n";}
        for(int i=0;i<GKE_EDGE_COUNT;i++){auto&e=GKE_EDGES[i];o<<L"edge"<<d<<d<<CsvCell(U8(GKE_NODES[e.a].id),d)<<d<<CsvCell(U8(GKE_NODES[e.b].id),d)<<d<<d<<e.documents<<d<<d<<d<<e.jaccard<<L"\r\n";}
    }
    WriteTextFile(path,o.str(),error);
}
static void ExportHistory(const std::wstring& path,std::wstring& error) {
    std::wstring ext=ExtensionOf(path);std::wostringstream o;
    auto item=[&](int i){auto&r=GKE_HISTORY[i];o<<L"{\"name\":"<<JsonEscape(U8(r.name))<<L",\"category\":"<<JsonEscape(U8(r.category))<<L",\"start_year_signed\":"<<r.startYear<<L",\"end_year_signed\":"<<r.endYear<<L",\"region\":"<<JsonEscape(U8(r.region))<<L",\"date_basis\":"<<JsonEscape(U8(r.dateBasis))<<L"}";};
    if(ext==L".json"){
        o<<L"[\n";for(int i=0;i<GKE_HISTORY_COUNT;i++){o<<L"  ";item(i);if(i+1<GKE_HISTORY_COUNT)o<<L",";o<<L"\n";}o<<L"]\n";
    }else if(ext==L".jsonl"||ext==L".ndjson"){
        for(int i=0;i<GKE_HISTORY_COUNT;i++){item(i);o<<L"\n";}
    }else{
        wchar_t d=ext==L".tsv"?L'\t':L',';
        o<<L"name"<<d<<L"category"<<d<<L"start_year_signed"<<d<<L"end_year_signed"<<d<<L"start_date"<<d<<L"end_date"<<d<<L"region"<<d<<L"date_basis\r\n";
        for(int i=0;i<GKE_HISTORY_COUNT;i++){auto&r=GKE_HISTORY[i];o<<CsvCell(U8(r.name),d)<<d<<CsvCell(U8(r.category),d)<<d<<r.startYear<<d<<r.endYear<<d<<CsvCell(SignedYear(r.startYear),d)<<d<<CsvCell(SignedYear(r.endYear),d)<<d<<CsvCell(U8(r.region),d)<<d<<CsvCell(U8(r.dateBasis),d)<<L"\r\n";}
    }
    WriteTextFile(path,o.str(),error);
}
static void ExportSources(const std::wstring& path,std::wstring& error) {
    std::wstring ext=ExtensionOf(path);std::wostringstream o;
    if(ext==L".json"){
        o<<L"[\n";for(int i=0;i<GKE_SOURCES_COUNT;i++){o<<L"  {\"source\":"<<JsonEscape(U8(GKE_SOURCES[i].label))<<L",\"records\":"<<GKE_SOURCES[i].count<<L"}";if(i+1<GKE_SOURCES_COUNT)o<<L",";o<<L"\n";}o<<L"]\n";
    }else if(ext==L".jsonl"||ext==L".ndjson"){
        for(int i=0;i<GKE_SOURCES_COUNT;i++)o<<L"{"<<JsonField(L"source",U8(GKE_SOURCES[i].label))<<L",\"records\":"<<GKE_SOURCES[i].count<<L"}\n";
    }else{
        wchar_t d=ext==L".tsv"?L'\t':L',';o<<L"source"<<d<<L"records\r\n";for(int i=0;i<GKE_SOURCES_COUNT;i++)o<<CsvCell(U8(GKE_SOURCES[i].label),d)<<d<<GKE_SOURCES[i].count<<L"\r\n";
    }
    WriteTextFile(path,o.str(),error);
}
static void ExportEvidence(const std::wstring& path,std::wstring& error) {
    std::wstring ext=ExtensionOf(path);std::wostringstream o;
    if(ext==L".json"||ext==L".jsonl"||ext==L".ndjson")o<<L"{\"documents\":"<<GKE_EVIDENCE_DOCUMENTS<<L",\"claim_candidates\":"<<GKE_CLAIM_CANDIDATES<<L",\"automated_claim_linking\":false,\"automated_evidence_polarity\":false,\"quality_assessment\":\"not performed\"}\n";
    else {wchar_t d=ext==L".tsv"?L'\t':L',';o<<L"metric"<<d<<L"value"<<d<<L"status\r\ndocuments"<<d<<GKE_EVIDENCE_DOCUMENTS<<d<<L"loaded\r\nclaim_candidates"<<d<<GKE_CLAIM_CANDIDATES<<d<<L"unreviewed_candidates\r\nautomated_claim_linking"<<d<<L"0"<<d<<L"disabled\r\nautomated_evidence_polarity"<<d<<L"0"<<d<<L"disabled\r\nquality_assessment"<<d<<L"0"<<d<<L"not_performed\r\n";}
    WriteTextFile(path,o.str(),error);
}
static void ExportData() {
    if((g_page==PAGE_HOME||g_page==PAGE_IMPORT||g_page==PAGE_MANUAL||g_page==PAGE_RECORDS||g_page==PAGE_PROJECT_GRAPH||g_page==PAGE_PROJECTS)&&g_importedRecords.empty()){
        MessageBoxW(g_hwnd,L"هنوز رکوردی برای خروجی گرفتن وارد نشده است. ابتدا یک فایل داده وارد کنید.",L"خروجی داده",MB_OK|MB_ICONINFORMATION|MB_RTLREADING);return;
    }
    const wchar_t* recordFilter=L"CSV (*.csv)\0*.csv\0JSON (*.json)\0*.json\0JSON Lines (*.jsonl)\0*.jsonl\0Tab separated (*.tsv)\0*.tsv\0RIS bibliography (*.ris)\0*.ris\0BibTeX (*.bib)\0*.bib\0All files (*.*)\0*.*\0\0";
    const wchar_t* analysisFilter=L"CSV (*.csv)\0*.csv\0JSON (*.json)\0*.json\0JSON Lines (*.jsonl)\0*.jsonl\0Tab separated (*.tsv)\0*.tsv\0All files (*.*)\0*.*\0\0";
    const wchar_t* filter=(g_page==PAGE_GRAPH||g_page==PAGE_HISTORY||g_page==PAGE_SOURCES||g_page==PAGE_EVIDENCE||g_page==PAGE_PROJECT_GRAPH)?analysisFilter:recordFilter;
    const wchar_t* ext=L"auto";std::wstring initial=L"GKE-export";
    std::wstring folder=g_config.defaultExportFolder;
    if(folder.empty())folder=L"";
    const wchar_t* extensions=(filter==analysisFilter)?L"csv;json;jsonl;tsv":L"csv;json;jsonl;tsv;ris;bib";
    std::wstring path=SaveDialog(L"خروجی گرفتن از داده‌های GKE",filter,ext,(folder.empty()?initial:folder+L"\\"+initial).c_str(),extensions);
    if(path.empty())return;
    std::wstring error;bool ok=false;
    if(g_page==PAGE_GRAPH)ExportGraph(path,error);
    else if(g_page==PAGE_PROJECT_GRAPH){
        if(g_projectGraphStale){
            int proceed=MessageBoxW(g_hwnd,L"گراف از آخرین تغییرات پروژه قدیمی است. آیا نسخهٔ محاسبه‌شدهٔ قبلی صادر شود؟",L"خروجی گراف قدیمی",MB_YESNO|MB_ICONWARNING|MB_RTLREADING);
            if(proceed!=IDYES)return;
        }
        ExportProjectGraph(path,error);
    }
    else if(g_page==PAGE_HISTORY)ExportHistory(path,error);
    else if(g_page==PAGE_SOURCES)ExportSources(path,error);
    else if(g_page==PAGE_EVIDENCE)ExportEvidence(path,error);
    else ok=ExportRecordsTo(path,g_importedRecords,error);
    if(g_page==PAGE_GRAPH||g_page==PAGE_PROJECT_GRAPH||g_page==PAGE_HISTORY||g_page==PAGE_SOURCES||g_page==PAGE_EVIDENCE)ok=error.empty();
    if(ok)SetStatus(L"خروجی ذخیره شد: "+path);
    else MessageBoxW(g_hwnd,error.c_str(),L"خروجی",MB_OK|MB_ICONERROR|MB_RTLREADING);
}
static void BrowseExportFolder() {
    BROWSEINFOW bi{};bi.hwndOwner=g_hwnd;bi.lpszTitle=L"پوشهٔ پیش‌فرض خروجی را انتخاب کنید";bi.ulFlags=BIF_RETURNONLYFSDIRS|BIF_NEWDIALOGSTYLE;
    PIDLIST_ABSOLUTE pid=SHBrowseForFolderW(&bi);if(!pid)return;
    wchar_t path[MAX_PATH]{};if(SHGetPathFromIDListW(pid,path)){g_config.defaultExportFolder=path;SetText(IDC_SETTINGS_EXPORT_DIR,g_config.defaultExportFolder);SaveConfig();}
    CoTaskMemFree(pid);
}
static void SaveSettingsFromPage() {
    g_config.defaultExportFolder=GetText(IDC_SETTINGS_EXPORT_DIR);
    g_config.autoSave=SendMessageW(GetDlgItem(g_hwnd,IDC_SETTINGS_AUTOSAVE),BM_GETCHECK,0,0)==BST_CHECKED;
    g_config.confirmClose=SendMessageW(GetDlgItem(g_hwnd,IDC_SETTINGS_CONFIRM),BM_GETCHECK,0,0)==BST_CHECKED;
    g_config.showWelcome=SendMessageW(GetDlgItem(g_hwnd,IDC_SETTINGS_WELCOME),BM_GETCHECK,0,0)==BST_CHECKED;
    int sp=static_cast<int>(SendMessageW(GetDlgItem(g_hwnd,IDC_SETTINGS_STARTUP),CB_GETCURSEL,0,0));
    g_config.startupPage=std::max(0,std::min(11,sp));
    const int limits[]={100,200,500,1000};int li=static_cast<int>(SendMessageW(GetDlgItem(g_hwnd,IDC_SETTINGS_GRAPH_NODES),CB_GETCURSEL,0,0));
    g_config.graphNodeLimit=limits[std::max(0,std::min(3,li))];
    SaveConfig();g_graphTopK=g_config.graphNodeLimit;
    int graphIndex=g_graphTopK==100?0:g_graphTopK==200?1:g_graphTopK==500?2:3;
    SendMessageW(GetDlgItem(g_hwnd,IDC_GRAPH_TOPK),CB_SETCURSEL,graphIndex,0);
    SetStatus(L"تنظیمات ذخیره شد.");
}
static void LoadSettingsToPage() {
    SetText(IDC_SETTINGS_EXPORT_DIR,g_config.defaultExportFolder);
    SendMessageW(GetDlgItem(g_hwnd,IDC_SETTINGS_AUTOSAVE),BM_SETCHECK,g_config.autoSave?BST_CHECKED:BST_UNCHECKED,0);
    SendMessageW(GetDlgItem(g_hwnd,IDC_SETTINGS_CONFIRM),BM_SETCHECK,g_config.confirmClose?BST_CHECKED:BST_UNCHECKED,0);
    SendMessageW(GetDlgItem(g_hwnd,IDC_SETTINGS_WELCOME),BM_SETCHECK,g_config.showWelcome?BST_CHECKED:BST_UNCHECKED,0);
    SendMessageW(GetDlgItem(g_hwnd,IDC_SETTINGS_STARTUP),CB_SETCURSEL,g_config.startupPage,0);
    int idx=g_config.graphNodeLimit==100?0:g_config.graphNodeLimit==200?1:g_config.graphNodeLimit==500?2:3;
    SendMessageW(GetDlgItem(g_hwnd,IDC_SETTINGS_GRAPH_NODES),CB_SETCURSEL,idx,0);
}
static void ExportImportTemplate() {
    std::wstring path=SaveDialog(L"ذخیرهٔ قالب ورود داده",L"CSV (*.csv)\0*.csv\0All files (*.*)\0*.*\0\0",L"csv",L"GKE-import-template.csv");
    if(path.empty())return;
    std::wstring sample=L"id,title,authors,year,doi,url,abstract,type,keywords,language\r\n"
        L"sample-001,Example research article,Example Author,2024,10.1234/example,https://example.org/article,Short abstract example,journal-article,knowledge graph;research,en\r\n"
        L"sample-002,Example book,Another Author,2021,,,Book description,book,history;science,en\r\n";
    std::wstring error;if(WriteTextFile(path,sample,error))SetStatus(L"قالب CSV ذخیره شد: "+path);
    else MessageBoxW(g_hwnd,error.c_str(),L"قالب ورود",MB_OK|MB_ICONERROR);
}
static void BrowseImportFile() {
    const wchar_t* filter=L"Supported data (*.csv;*.tsv;*.json;*.ris;*.bib;*.jsonl;*.ndjson;*.txt)\0*.csv;*.tsv;*.json;*.ris;*.bib;*.jsonl;*.ndjson;*.txt\0All files (*.*)\0*.*\0\0";
    std::wstring p=OpenDialog(L"انتخاب فایل داده",filter);if(!p.empty()){
        SetText(IDC_IMPORT_PATH,p);g_lastImportPath=p;
        std::vector<ImportedRecord> preview;std::wstring error;
        if(ParseImport(p,preview,error))g_importReport=L"آمادهٔ ورود: "+Number(preview.size())+L" رکورد دارای عنوان شناسایی شد.\nپس از تأیید، رکوردهای تکراری با پروژه مقایسه و حذف می‌شوند.\nفایل: "+p;
        else g_importReport=L"پیش‌بررسی فایل ناموفق بود: "+error;
        SetText(IDC_IMPORT_NOTES,g_importReport);InvalidateRect(g_hwnd,nullptr,FALSE);
    }
}
static void ApplyImportPage() {
    std::wstring p=GetText(IDC_IMPORT_PATH);if(p.empty())p=g_lastImportPath;
    if(p.empty()){BrowseImportFile();return;}
    std::vector<ImportedRecord> incoming;std::wstring error;
    if(!ParseImport(p,incoming,error)){MessageBoxW(g_hwnd,error.c_str(),L"ورود داده",MB_OK|MB_ICONWARNING|MB_RTLREADING);return;}
    g_lastImportPath=p;size_t skipped=0,duplicates=0;size_t added=MergeImported(incoming,skipped,duplicates);
    g_lastImportAdded=added;g_lastImportSkipped=skipped;g_lastImportDuplicates=duplicates;
    g_importReport=L"فایل: "+p+L"\nرکورد جدید: "+Number(added)+L"  ·  تکراری: "+Number(duplicates)+L"  ·  بدون عنوان: "+Number(skipped)+L"\nکل رکوردهای پروژه: "+Number(g_importedRecords.size());
    if(added){g_projectDirty=true;g_selectedRecord=static_cast<int>(g_importedRecords.size())-1;MarkProjectGraphStale();AutoSaveProject();}
    SetText(IDC_IMPORT_NOTES,g_importReport);
    SetStatus(L"ورود داده پایان یافت.");InvalidateRect(g_hwnd,nullptr,FALSE);
}
static void ClearManualRecordForm() {
    SetText(IDC_RECORD_TITLE,L"");SetText(IDC_RECORD_AUTHORS,L"");SetText(IDC_RECORD_YEAR,L"");
    SetText(IDC_RECORD_DOI,L"");SetText(IDC_RECORD_URL,L"");SetText(IDC_RECORD_KEYWORDS,L"");SetText(IDC_RECORD_ABSTRACT,L"");
    SendMessageW(GetDlgItem(g_hwnd,IDC_RECORD_TYPE),CB_SETCURSEL,0,0);
}
static void SaveManualRecord() {
    ImportedRecord r;
    r.title=GetText(IDC_RECORD_TITLE);r.authors=GetText(IDC_RECORD_AUTHORS);r.year=GetText(IDC_RECORD_YEAR);
    r.doi=GetText(IDC_RECORD_DOI);r.url=GetText(IDC_RECORD_URL);r.keywords=GetText(IDC_RECORD_KEYWORDS);r.abstractText=GetText(IDC_RECORD_ABSTRACT);r.source=L"manual-entry";
    const wchar_t* types[]={L"article",L"book",L"book_chapter",L"dataset",L"manuscript",L"report",L"note"};
    int type=std::max(0,std::min(6,static_cast<int>(SendMessageW(GetDlgItem(g_hwnd,IDC_RECORD_TYPE),CB_GETCURSEL,0,0))));r.type=types[type];
    if(r.title.empty()){MessageBoxW(g_hwnd,L"عنوان منبع الزامی است.",L"ثبت دستی منبع",MB_OK|MB_ICONWARNING|MB_RTLREADING);SetFocus(GetDlgItem(g_hwnd,IDC_RECORD_TITLE));return;}
    std::vector<ImportedRecord> one;one.push_back(r);size_t skipped=0,duplicates=0;size_t added=MergeImported(one,skipped,duplicates);
    if(added){g_projectDirty=true;MarkProjectGraphStale();AutoSaveProject();g_importReport=L"منبع دستی ثبت شد: "+r.title+L"\nکل رکوردهای پروژه: "+Number(g_importedRecords.size());SetStatus(L"منبع دستی به پروژه افزوده شد.");ClearManualRecordForm();g_selectedRecord=static_cast<int>(g_importedRecords.size())-1;ChangePage(PAGE_RECORDS);}
    else if(duplicates){MessageBoxW(g_hwnd,L"این منبع احتمالاً قبلاً وارد شده است؛ بر اساس DOI یا عنوان و سال تکراری تشخیص داده شد.",L"رکورد تکراری",MB_OK|MB_ICONINFORMATION|MB_RTLREADING);}
    else MessageBoxW(g_hwnd,L"رکورد ثبت نشد. عنوان را بررسی کنید.",L"ثبت دستی منبع",MB_OK|MB_ICONWARNING);
}
static void NewProjectPage() { NewProject(); }

static bool HttpRequest(const std::wstring& url,const std::wstring& method,const std::wstring& headers,const std::string& body,std::string& response,std::wstring& error) {
    URL_COMPONENTS uc{};uc.dwStructSize=sizeof(uc);uc.dwSchemeLength=static_cast<DWORD>(-1);uc.dwHostNameLength=static_cast<DWORD>(-1);uc.dwUrlPathLength=static_cast<DWORD>(-1);uc.dwExtraInfoLength=static_cast<DWORD>(-1);
    if(!InternetCrackUrlW(url.c_str(),0,0,&uc)){error=L"نشانی API معتبر نیست.";return false;}
    std::wstring host(uc.lpszHostName,uc.dwHostNameLength),path(uc.lpszUrlPath,uc.dwUrlPathLength);
    if(uc.dwExtraInfoLength)path.append(uc.lpszExtraInfo,uc.dwExtraInfoLength);if(path.empty())path=L"/";
    bool https=uc.nScheme==INTERNET_SCHEME_HTTPS;
    bool local=host==L"localhost"||host==L"127.0.0.1";
    if(!https&&!local){error=L"برای سرویس راه‌دور فقط HTTPS مجاز است؛ HTTP فقط برای localhost پذیرفته می‌شود.";return false;}
    HINTERNET session=InternetOpenW(L"GKE-Native-Windows/1.5",INTERNET_OPEN_TYPE_PRECONFIG,nullptr,nullptr,0);
    if(!session){error=L"راه‌اندازی WinINet ناموفق بود.";return false;}
    DWORD timeout=20000,receive=60000;InternetSetOptionW(session,INTERNET_OPTION_CONNECT_TIMEOUT,&timeout,sizeof(timeout));InternetSetOptionW(session,INTERNET_OPTION_SEND_TIMEOUT,&timeout,sizeof(timeout));InternetSetOptionW(session,INTERNET_OPTION_RECEIVE_TIMEOUT,&receive,sizeof(receive));
    HINTERNET conn=InternetConnectW(session,host.c_str(),uc.nPort,nullptr,nullptr,INTERNET_SERVICE_HTTP,0,0);
    if(!conn){error=L"اتصال به ارائه‌دهنده برقرار نشد.";InternetCloseHandle(session);return false;}
    DWORD flags=INTERNET_FLAG_RELOAD|INTERNET_FLAG_NO_CACHE_WRITE|INTERNET_FLAG_KEEP_CONNECTION;if(https)flags|=INTERNET_FLAG_SECURE;
    HINTERNET req=HttpOpenRequestW(conn,method.c_str(),path.c_str(),nullptr,nullptr,nullptr,flags,0);
    if(!req){error=L"ساخت درخواست HTTP ناموفق بود.";InternetCloseHandle(conn);InternetCloseHandle(session);return false;}
    std::wstring allHeaders=headers+L"Accept: application/json\r\n";
    BOOL ok=HttpSendRequestW(req,allHeaders.c_str(),static_cast<DWORD>(allHeaders.size()),body.empty()?nullptr:const_cast<char*>(body.data()),static_cast<DWORD>(body.size()));
    if(!ok){error=L"ارسال درخواست امن ناموفق بود. اتصال، TLS و تنظیمات سیستم را بررسی کنید.";InternetCloseHandle(req);InternetCloseHandle(conn);InternetCloseHandle(session);return false;}
    DWORD code=0,size=sizeof(code);HttpQueryInfoW(req,HTTP_QUERY_STATUS_CODE|HTTP_QUERY_FLAG_NUMBER,&code,&size,nullptr);
    char buffer[8192];DWORD got=0;while(InternetReadFile(req,buffer,sizeof(buffer),&got)&&got)response.append(buffer,got);
    InternetCloseHandle(req);InternetCloseHandle(conn);InternetCloseHandle(session);
    if(code<200||code>=300){std::wstring detail=U8(response.c_str());error=L"ارائه‌دهنده پاسخ خطا داد (HTTP "+std::to_wstring(code)+L"): "+detail.substr(0,350);return false;}
    return true;
}
static bool CallModel(const ModelProfile& m,const std::wstring& prompt,std::wstring& answer,std::wstring& error) {
    std::wstring url=m.endpoint,headers=L"Content-Type: application/json; charset=utf-8\r\n";
    std::wstring body;
    if(m.protocol==L"openai"){
        if(!m.key.empty())headers+=L"Authorization: Bearer "+m.key+L"\r\n";
        body=L"{\"model\":"+JsonEscape(m.model)+L",\"messages\":[{\"role\":\"user\",\"content\":"+JsonEscape(prompt)+L"}],\"max_tokens\":1400,\"temperature\":0.2}";
    }else if(m.protocol==L"anthropic"){
        headers+=L"x-api-key: "+m.key+L"\r\nanthropic-version: 2023-06-01\r\n";
        body=L"{\"model\":"+JsonEscape(m.model)+L",\"max_tokens\":1400,\"messages\":[{\"role\":\"user\",\"content\":"+JsonEscape(prompt)+L"}]}";
    }else if(m.protocol==L"gemini"){
        size_t p=url.find(L"{model}");if(p!=std::wstring::npos)url.replace(p,7,m.model);
        url+=(url.find(L'?')==std::wstring::npos?L"?":L"&");url+=L"key="+UrlEncode(m.key);
        body=L"{\"contents\":[{\"parts\":[{\"text\":"+JsonEscape(prompt)+L"}]}],\"generationConfig\":{\"maxOutputTokens\":1400,\"temperature\":0.2}}";
    }else{error=L"پروتکل API پشتیبانی نمی‌شود.";return false;}
    std::string response;if(!HttpRequest(url,L"POST",headers,Utf8(body),response,error))return false;
    std::wstring text;
    if(m.protocol==L"openai")text=ExtractJsonString(response,"content");
    else if(m.protocol==L"anthropic")text=ExtractJsonString(response,"text");
    else text=ExtractJsonString(response,"text");
    answer=text.empty()?U8(response.c_str()):text;
    return true;
}
static DWORD WINAPI ModelWorker(LPVOID p) {
    std::unique_ptr<ModelRequest> job(static_cast<ModelRequest*>(p));
    std::wstring answer,error;
    bool ok=CallModel(job->profile,job->prompt,answer,error);
    auto result=new UiResult{job->kind,ok?answer:error};
    if(!PostMessageW(job->owner,WM_GKE_RESULT,0,reinterpret_cast<LPARAM>(result)))delete result;
    return 0;
}
static void StartModelCall(int kind) {
    if(g_busy)return;
    ModelProfile profile;std::wstring prompt;
    if(kind==1){
        profile.name=GetText(IDC_MODEL_NAME);profile.protocol=GetText(IDC_MODEL_PROTOCOL);profile.endpoint=GetText(IDC_MODEL_ENDPOINT);profile.model=GetText(IDC_MODEL_ID);profile.key=GetText(IDC_MODEL_KEY);
        prompt=L"Return only the word OK.";
    }else{
        if(g_selectedModel<0||g_selectedModel>=static_cast<int>(g_config.models.size())){MessageBoxW(g_hwnd,L"ابتدا یک مدل را از فهرست انتخاب کنید.",L"GKE",MB_OK|MB_ICONINFORMATION);return;}
        profile=g_config.models[g_selectedModel];prompt=GetText(IDC_MODEL_PROMPT);
        if(prompt.empty()){MessageBoxW(g_hwnd,L"پرسش یا دستور پژوهشی را بنویسید.",L"GKE",MB_OK|MB_ICONINFORMATION);return;}
    }
    bool local=profile.endpoint.find(L"http://localhost")==0||profile.endpoint.find(L"http://127.0.0.1")==0;
    if(profile.name.empty()||profile.endpoint.empty()||profile.model.empty()||(profile.key.empty()&&!(local&&profile.protocol==L"openai"))){
        MessageBoxW(g_hwnd,L"نام، endpoint، شناسهٔ مدل و کلید سرویس ابری را کامل کنید.",L"GKE",MB_OK|MB_ICONWARNING);return;
    }
    if(profile.endpoint.find(L"https://")!=0&&!local){MessageBoxW(g_hwnd,L"برای ارائه‌دهندهٔ راه‌دور فقط HTTPS مجاز است.",L"GKE",MB_OK|MB_ICONWARNING);return;}
    ModelRequest* job=new ModelRequest{g_hwnd,profile,prompt,kind};
    HANDLE t=CreateThread(nullptr,0,ModelWorker,job,0,nullptr);
    if(!t){delete job;MessageBoxW(g_hwnd,L"شروع درخواست ناموفق بود.",L"GKE",MB_OK|MB_ICONERROR);return;}
    CloseHandle(t);g_busy=true;SetStatus(L"درخواست به مدل هوش مصنوعی ارسال شد…");
}
struct GKEJobRequest {
    HWND owner=nullptr;
    std::wstring base, token;
    int topK=1000, minEdge=2, startYear=-600, endYear=2026;
};
static DWORD WINAPI GKEWorker(LPVOID raw) {
    std::unique_ptr<GKEJobRequest> job(static_cast<GKEJobRequest*>(raw));
    std::wstring auth=L"Authorization: Bearer "+job->token+L"\r\nContent-Type: application/json; charset=utf-8\r\n";
    std::wostringstream b;
    b<<L"{\"top_k\":"<<job->topK<<L",\"min_edge_frequency\":"<<job->minEdge
     <<L",\"max_edges\":"<<std::min(50000,std::max(5000,job->topK*30))
     <<L",\"start_year\":"<<job->startYear<<L",\"end_year\":"<<job->endYear<<L"}";
    std::string response;std::wstring error;
    bool ok=HttpRequest(job->base+L"/api/network",L"POST",auth,Utf8(b.str()),response,error);
    std::wstring message;
    if(!ok)message=L"ثبت تحلیل ناموفق بود: "+error;
    else {
        std::wstring jobId=ExtractJsonString(response,"job_id");
        if(jobId.empty())message=L"درگاه پاسخ داد اما شناسهٔ تحلیل دریافت نشد: "+U8(response.c_str()).substr(0,350);
        else {
            bool finished=false;std::wstring state;
            for(int i=0;i<90;i++){
                Sleep(2000);std::string statusBody;std::wstring pollError;
                if(!HttpRequest(job->base+L"/api/jobs/"+jobId,L"GET",auth,"",statusBody,pollError))continue;
                state=ExtractJsonString(statusBody,"status");
                if(state==L"completed"){finished=true;break;}
                if(state==L"failed"){message=L"پردازش تحلیل ناموفق بود: "+ExtractJsonString(statusBody,"error");break;}
            }
            if(finished){
                std::string latest;std::wstring latestError;
                if(HttpRequest(job->base+L"/api/network/latest",L"GET",auth,"",latest,latestError)){
                    wchar_t docs[MAX_PATH]{};SHGetFolderPathW(nullptr,CSIDL_PERSONAL,nullptr,SHGFP_TYPE_CURRENT,docs);
                    std::wstring file=std::wstring(docs)+L"\\GKE-latest-network.json";
                    HANDLE f=CreateFileW(file.c_str(),GENERIC_WRITE,0,nullptr,CREATE_ALWAYS,FILE_ATTRIBUTE_NORMAL,nullptr);
                    if(f!=INVALID_HANDLE_VALUE){DWORD written=0;WriteFile(f,latest.data(),static_cast<DWORD>(latest.size()),&written,nullptr);CloseHandle(f);}
                    message=L"تحلیل ابری تکمیل شد. شناسه: "+jobId+L"\nخروجی شبکه در پوشهٔ Documents ذخیره شد.\nاین پنجره تا زمان بارگذاری نسخهٔ بعدی، گراف بسته‌شدهٔ فعلی را نمایش می‌دهد.";
                }else message=L"تحلیل تکمیل شد، اما دریافت خروجی آخرین شبکه ناموفق بود: "+latestError;
            }else if(message.empty())message=L"درخواست ثبت شد اما تا پایان مهلت این پنجره کامل نشد. شناسه: "+jobId;
        }
    }
    auto result=new UiResult{3,message};
    if(!PostMessageW(job->owner,WM_GKE_RESULT,0,reinterpret_cast<LPARAM>(result)))delete result;
    return 0;
}
static void StartGKEAnalysis() {
    if(g_busy)return;
    std::wstring token=GetText(IDC_GKE_TOKEN);
    if(token.empty()){MessageBoxW(g_hwnd,L"برای تحلیل ابری، توکن GKE را در کادر «توکن درگاه» وارد کنید.",L"GKE",MB_OK|MB_ICONINFORMATION);return;}
    std::wstring start=GetText(IDC_GRAPH_FROM),end=GetText(IDC_GRAPH_TO);
    wchar_t* ep=nullptr;long sy=wcstol(start.c_str(),&ep,10);if(start.empty()||ep==start.c_str()||*ep){MessageBoxW(g_hwnd,L"سال شروع معتبر نیست.",L"GKE",MB_OK|MB_ICONWARNING);return;}
    long ey=wcstol(end.c_str(),&ep,10);if(end.empty()||ep==end.c_str()||*ep||sy>ey){MessageBoxW(g_hwnd,L"سال پایان معتبر نیست یا از سال شروع کوچک‌تر است.",L"GKE",MB_OK|MB_ICONWARNING);return;}
    const int tops[]={100,200,500,1000},edges[]={1,2,10,25,50};
    int ti=std::max(0,std::min(3,ComboIndex(IDC_GRAPH_TOPK))),ei=std::max(0,std::min(4,ComboIndex(IDC_GRAPH_EDGE)));
    g_config.gatewayToken=token;SaveConfig();
    GKEJobRequest* job=new GKEJobRequest{g_hwnd,g_config.gateway,token,tops[ti],edges[ei],static_cast<int>(sy),static_cast<int>(ey)};
    HANDLE t=CreateThread(nullptr,0,GKEWorker,job,0,nullptr);
    if(!t){delete job;MessageBoxW(g_hwnd,L"شروع تحلیل ابری ناموفق بود.",L"GKE",MB_OK|MB_ICONERROR);return;}
    CloseHandle(t);g_busy=true;SetStatus(L"درخواست تحلیل به درگاه GKE ارسال شد…");
}

static void ShowGuide() {
    const wchar_t* title=L"راهنمای GKE";
    const wchar_t* home=L"نمای کلی / شروع سریع\n\n۱) برای شروع، یک پروژهٔ تازه بسازید یا فایل پروژه را باز کنید.\n۲) از گزینهٔ «ورود اطلاعات» یک فایل CSV، TSV، JSON، RIS، BibTeX، JSONL یا TXT انتخاب کنید.\n۳) پس از ورود، تعداد رکوردهای جدید، موارد تکراری و ردیف‌های ناقص را می‌بینید.\n۴) گراف، اطلس، منابع و صف بررسی شواهد را کاوش کنید.\n۵) پروژه را ذخیره و دادهٔ صفحهٔ جاری را به فرمت مناسب صادر کنید.\n\nGKE ابزار کشف و سامان‌دهی داده است؛ شمار فراوانی یا هم‌وقوعی به‌تنهایی اثبات علمی نیست.";
    const wchar_t* graph=L"گراف دانش\n\n۱) روی گره کلیک کنید تا جزئیات و همسایه‌ها در پنل سمت راست نمایش داده شوند.\n۲) از کادر جست‌وجو، مفهوم موردنظر را پیدا کنید.\n۳) تعداد گره و حداقل فراوانی رابطه را تنظیم کنید.\n۴) از نوار فرمان خروجی CSV، TSV، JSON یا JSONL بگیرید.\n۵) توکن درگاه GKE را فقط در صورت نیاز به تحلیل ابری وارد کنید.\n\nهر یال بیانگر هم‌وقوعی فراداده‌ای در یک رکورد است؛ نه علیت یا تأیید علمی.";
    const wchar_t* history=L"اطلس تاریخی\n\n۱) چهار شاخص بالای صفحه تعداد رکوردها، بازه‌ها، رویدادهای ثبت و موارد ناقص را نشان می‌دهند.\n۲) با دکمه‌های قبلی و بعدی، رکوردهای تاریخی را مرور کنید.\n۳) پنل‌های دسته‌ها، خانوادهٔ اسناد، برچسب‌ها و مناطق برای مقایسه هستند.\n۴) با فرمان خروجی، داده‌ها را در CSV، TSV، JSON یا JSONL ذخیره کنید.\n\nتاریخ ثبت یا دامنهٔ زمانی گزارش‌شده الزاماً تاریخ پیدایش یا استمرار یک سنت نیست.";
    const wchar_t* sources=L"پوشش منابع\n\n۱) جدول منابع تعداد رکوردهای واردشده از هر منبع را نشان می‌دهد.\n۲) فهرست زبان‌ها از کدهای زبان خام ارائه‌دهندگان ساخته شده است.\n۳) از نوار فرمان خروجی CSV، TSV، JSON یا JSONL بگیرید.\n\nتعداد بیشتر به معنی کیفیت بالاتر، نمایندگی جهانی یا پوشش کامل نیست.";
    const wchar_t* evidence=L"ارزیابی شواهد\n\n۱) نامزد جمله، فقط متن استخراج‌شده برای بررسی انسانی است.\n۲) ادعا را به منبع اصلی و بخش دقیق متن پیوند دهید.\n۳) روش مطالعه، محدودیت‌ها و خطر سوگیری را بررسی کنید.\n۴) شواهد موافق، مخالف و خنثی را جداگانه ثبت کنید.\n\nدر دادهٔ فعلی، پیونددهی خودکار ادعاها، قطبیت شواهد و ارزیابی کیفیت انجام نشده است.";
    const wchar_t* importing=L"ورود اطلاعات\n\n۱) فایل را از رایانه انتخاب کنید؛ یا از صفحهٔ «ثبت دستی منبع» یک رکورد بسازید.\n۲) CSV/TSV باید در ردیف اول عنوان ستون داشته باشد؛ ستون عنوان یا title الزامی است.\n۳) JSON می‌تواند آرایه‌ای از رکوردها یا یک رکورد باشد؛ JSONL یعنی هر خط یک شیء JSON مستقل. RIS و BibTeX برای منابع کتاب‌شناختی مناسب‌اند.\n۴) TXT هر خط غیرخالی را به‌عنوان یک عنوان/یادداشت وارد می‌کند.\n۵) رکوردهای بدون عنوان رد می‌شوند و رکوردهای هم‌DOI یا هم‌عنوان/سال تکراری گزارش می‌شوند.\n۶) پس از بررسی گزارش، پروژه را ذخیره کنید.";
    const wchar_t* projectGraph=L"گراف دانش پروژه\n\n۱) ابتدا از صفحهٔ ورود فایل یا ثبت دستی، رکورد وارد کنید.\n۲) «بازسازی گراف» را بزنید؛ محاسبه در پس‌زمینه انجام می‌شود.\n۳) کلیدواژه‌های صریح منبع با نامزدهای استخراج‌شده از عنوان/چکیده جداگانه نمایش داده می‌شوند.\n۴) گره سبز یعنی برچسب نرمال‌شده با یک مفهوم snapshot پایه تطبیق دقیق دارد؛ این تطبیق مترادف‌بودن کامل را ثابت نمی‌کند.\n۵) پنل هر گره، رکوردهای پشتیبان را نشان می‌دهد. خروجی JSON، JSONL، CSV یا TSV منشأ گره و یال را نگه می‌دارد.\n\nرابطه‌ها فقط هم‌وقوعی در یک رکورد هستند؛ رابطهٔ علّی، اثبات، پذیرش یا نفوذ تاریخی از آن‌ها استنتاج نمی‌شود. تغییر داده‌ها گراف قبلی را stale می‌کند و برای محاسبهٔ مجدد باید بازسازی را اجرا کنید.";
    const wchar_t* records=L"رکوردهای پروژه\n\n۱) فهرست منابع واردشده یا ثبت‌شده را در سمت چپ ببینید.\n۲) برای پیدا کردن منبع، عنوان، نویسنده، سال، DOI، کلیدواژه یا چکیده را جست‌وجو کنید.\n۳) با انتخاب هر سطر، جزئیات، منشأ و نشانی آن نمایش داده می‌شود.\n۴) رکورد نامطلوب را با دکمهٔ حذف پاک کنید؛ تغییرات پروژه نیازمند ذخیره‌اند.\n۵) از نوار فرمان CSV، TSV، JSON، JSONL، RIS یا BibTeX خروجی بگیرید.\n\nرکوردهای واردشده در پروژه نگهداری می‌شوند؛ در این نسخه به‌صورت خودکار گراف snapshot تعبیه‌شده را بازآموزی نمی‌کنند.";
    const wchar_t* manual=L"ثبت دستی منبع\n\n۱) عنوان منبع را وارد کنید؛ عنوان تنها فیلد اجباری است.\n۲) نویسنده، سال، نوع منبع، DOI و URL را در صورت دسترس وارد کنید.\n۳) چکیده یا توضیح کوتاه را برای یافتن و شناسایی بهتر نگه دارید.\n۴) دکمهٔ «ثبت منبع» را بزنید؛ رکورد تکراری بر اساس DOI یا عنوان و سال گزارش می‌شود.\n۵) پس از ثبت، پروژه را ذخیره یا خروجی بگیرید.";
    const wchar_t* projects=L"پروژه‌ها و ذخیره‌سازی\n\n۱) فایل پروژهٔ GKE با پسوند gkeproj رکوردهای واردشده را نگه می‌دارد.\n۲) ذخیره، ذخیره با نام جدید، بازکردن و پروژهٔ تازه از همین صفحه یا نوار فرمان در دسترس است.\n۳) در صورت فعال بودن، ذخیرهٔ خودکار پس از ورود داده و تغییرات مهم انجام می‌شود.\n۴) کلید API و توکن‌های شخصی در فایل پروژه قرار نمی‌گیرند؛ تنظیمات جداگانه و رمزنگاری‌شده‌اند.\n\nبرای تبادل با ابزارهای دیگر، خروجی CSV، TSV، JSON، JSONL، RIS یا BibTeX بگیرید.";
    const wchar_t* models=L"مدل‌های هوش مصنوعی\n\n۱) نام دلخواه، پروتکل API، endpoint کامل، شناسهٔ مدل و کلید را وارد کنید.\n۲) «آزمایش اتصال» را بزنید؛ پس از موفقیت «ذخیرهٔ مدل» را انتخاب کنید.\n۳) روی کارت مدل ذخیره‌شده کلیک کنید تا فعال شود.\n۴) پرسش را در محیط آزمایش بنویسید و ارسال کنید.\n۵) برای ویرایش یا حذف، مدل را از فهرست انتخاب کنید.\n\nپروتکل‌ها: OpenAI-compatible، Anthropic Messages و Gemini REST. از نشانی HTTPS استفاده کنید؛ HTTP فقط برای localhost مجاز است. کلیدها با DPAPI در حساب فعلی Windows رمزنگاری می‌شوند.";
    const wchar_t* settings=L"تنظیمات\n\n۱) پوشهٔ پیش‌فرض خروجی را تعیین کنید.\n۲) ذخیرهٔ خودکار را روشن یا خاموش کنید.\n۳) تعیین کنید هنگام بستن برنامه، تغییرات ذخیره‌نشده تأیید بخواهند یا نه.\n۴) صفحهٔ آغازین و تعداد پیش‌فرض گره‌های گراف را انتخاب کنید.\n۵) حتماً «ذخیرهٔ تنظیمات» را بزنید.\n\nتنظیمات در پروفایل کاربر Windows با DPAPI رمزنگاری می‌شوند.";
    const wchar_t* text[]={home,graph,history,sources,evidence,importing,manual,records,projectGraph,projects,models,settings};
    MessageBoxW(g_hwnd,text[std::max(0,std::min(11,g_page))],title,MB_OK|MB_ICONINFORMATION|MB_RTLREADING);
}
static void UpdateModelFormFromSelection() {
    if(g_selectedModel<0||g_selectedModel>=static_cast<int>(g_config.models.size()))return;
    const auto&m=g_config.models[g_selectedModel];
    SetText(IDC_MODEL_NAME,m.name);SetText(IDC_MODEL_ENDPOINT,m.endpoint);SetText(IDC_MODEL_ID,m.model);SetText(IDC_MODEL_KEY,m.key);
    HWND combo=GetDlgItem(g_hwnd,IDC_MODEL_PROTOCOL);
    int count=static_cast<int>(SendMessageW(combo,CB_GETCOUNT,0,0));
    for(int i=0;i<count;i++){wchar_t b[100]{};SendMessageW(combo,CB_GETLBTEXT,i,reinterpret_cast<LPARAM>(b));if((m.protocol==L"openai"&&i==0)||(m.protocol==L"anthropic"&&i==1)||(m.protocol==L"gemini"&&i==2)){SendMessageW(combo,CB_SETCURSEL,i,0);break;}}
}
static void SaveModelFromForm() {
    ModelProfile m{GetText(IDC_MODEL_NAME),L"openai",GetText(IDC_MODEL_ENDPOINT),GetText(IDC_MODEL_ID),GetText(IDC_MODEL_KEY)};
    int pi=ComboIndex(IDC_MODEL_PROTOCOL);m.protocol=(pi==1?L"anthropic":pi==2?L"gemini":L"openai");
    bool local=m.endpoint.find(L"http://localhost")==0||m.endpoint.find(L"http://127.0.0.1")==0;
    if(m.name.empty()||m.endpoint.empty()||m.model.empty()||(m.key.empty()&&!(local&&m.protocol==L"openai"))||(m.endpoint.find(L"https://")!=0&&!local)){
        MessageBoxW(g_hwnd,L"اطلاعات اتصال کامل یا معتبر نیست. سرویس راه‌دور باید HTTPS باشد.",L"GKE",MB_OK|MB_ICONWARNING);return;
    }
    if(g_selectedModel>=0&&g_selectedModel<static_cast<int>(g_config.models.size()))g_config.models[g_selectedModel]=m;
    else{g_config.models.push_back(m);g_selectedModel=static_cast<int>(g_config.models.size())-1;}
    SaveConfig();SetStatus(L"اتصال مدل در فضای امن Windows ذخیره شد.");InvalidateRect(g_hwnd,nullptr,FALSE);
}
static void ClearModelForm() {
    g_selectedModel=-1;
    SetText(IDC_MODEL_NAME,L"");SetText(IDC_MODEL_ENDPOINT,L"https://api.openai.com/v1/chat/completions");SetText(IDC_MODEL_ID,L"gpt-4o-mini");SetText(IDC_MODEL_KEY,L"");SetText(IDC_MODEL_PROMPT,L"");
    SendMessageW(GetDlgItem(g_hwnd,IDC_MODEL_PROTOCOL),CB_SETCURSEL,0,0);InvalidateRect(g_hwnd,nullptr,FALSE);
}
static void UpdateLayoutAndPaint() { LayoutControls();InvalidateRect(g_hwnd,nullptr,FALSE); }
static void ChangePage(int page) {
    g_page=std::max(0,std::min(11,page));g_helpVisible=false;
    if(g_page==PAGE_SETTINGS)LoadSettingsToPage();
    if(g_page==PAGE_IMPORT)SetText(IDC_IMPORT_NOTES,g_importReport);
    LayoutControls();InvalidateRect(g_hwnd,nullptr,TRUE);SetFocus(g_hwnd);
}
static bool Hit(RECT r,int x,int y){return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;}
static void HandleClick(int x,int y) {
    // Persistent top action bar (always visible, regardless of page).
    if(y>=68&&y<=101){
        if(x>=238&&x<328){NewProject();return;}
        if(x>=336&&x<420){OpenProject();return;}
        if(x>=428&&x<506){SaveProject();return;}
        if(x>=514&&x<604){ChangePage(PAGE_IMPORT);BrowseImportFile();return;}
        if(x>=612&&x<690){ExportData();return;}
        if(x>=698&&x<786){ChangePage(PAGE_SETTINGS);LoadSettingsToPage();return;}
        if(x>=g_width-122&&x<=g_width-16){ShowGuide();return;}
    }
    // Primary navigation is deliberately grouped by task, not by data source.
    if(x<220&&y>=122&&y<122+12*31){int page=(y-122)/31;if(page>=0&&page<12){ChangePage(page);return;}}

    if(g_page==PAGE_HOME){
        int w=g_width-264,gap=12,cardW=(w-gap*2)/3;
        int buttonTop=190+134-37,buttonBottom=190+134-10;
        if(y>=buttonTop&&y<=buttonBottom){
            int a=240,b=240+cardW+gap,c=240+2*(cardW+gap);
            if(x>=a+16&&x<=a+160){ChangePage(PAGE_IMPORT);BrowseImportFile();return;}
            if(x>=b+16&&x<=b+160){ChangePage(PAGE_GRAPH);return;}
            if(x>=c+16&&x<=c+160){ExportData();return;}
        }
        int rightPanel=240+static_cast<int>(w*.58)+12;
        int panelBottom=g_height-67;
        int projectTop=panelBottom-(g_height<800?48:76);
        if(y>=projectTop&&y<=projectTop+35){
            if(x>=rightPanel+14&&x<rightPanel+150){NewProject();return;}
            if(x>=rightPanel+160&&x<rightPanel+296){OpenProject();return;}
        }
        return;
    }
    if(g_page==PAGE_GRAPH){
        int left=238,w=g_width-552;
        if(y>=212&&y<=248){
            if(x>=left+w-132){ShowGuide();return;}
            if(x>=left+w-300&&x<left+w-165){g_showIsolated=!g_showIsolated;InvalidateRect(g_hwnd,nullptr,FALSE);return;}
            if(x>=left+w-465&&x<left+w-310){StartGKEAnalysis();return;}
        }
        int id=HitNode(x,y);if(id>=0){g_selectedNode=id;InvalidateRect(g_hwnd,nullptr,FALSE);}
        return;
    }
    if(g_page==PAGE_HISTORY){
        if(y>=281&&y<=307&&x>=252&&x<310){g_selectedHistory=std::max(0,g_selectedHistory-1);InvalidateRect(g_hwnd,nullptr,FALSE);return;}
        if(y>=281&&y<=307&&x>=314&&x<370){g_selectedHistory=std::min(GKE_HISTORY_COUNT-1,g_selectedHistory+1);InvalidateRect(g_hwnd,nullptr,FALSE);return;}
        return;
    }
    if(g_page==PAGE_PROJECT_GRAPH){
        int w=g_width-264;
        if(y>=176&&y<=208&&x>=240+w-350&&x<=240+w-200){BuildProjectGraphAsync();return;}
        if(y>=176&&y<=208&&x>=240+w-190&&x<=240+w-62){ExportData();return;}
        int id=HitProjectGraphNode(x,y);if(id>=0){g_selectedProjectConcept=id;InvalidateRect(g_hwnd,nullptr,FALSE);}
        return;
    }
    if(g_page==PAGE_RECORDS){
        int x0=240,w=g_width-264,listW=std::max(300,static_cast<int>(w*.39));int top=271,bottom=g_height-68,rowHeight=35;
        int listLeft=x0,listRight=x0+listW;int rows=std::max(1,(bottom-(218+53)-54)/rowHeight);
        auto visible=VisibleRecordIndices();
        if(x>=listLeft&&x<=listRight&&y>=top&&y<top+rows*rowHeight){
            int row=(y-top)/rowHeight;if(g_recordOffset+row<static_cast<int>(visible.size()))g_selectedRecord=visible[g_recordOffset+row];
            InvalidateRect(g_hwnd,nullptr,FALSE);return;
        }
        if(g_selectedRecord>=0&&g_selectedRecord<static_cast<int>(g_importedRecords.size())&&x>=g_width-180&&x<=g_width-36&&y>=bottom-54&&y<=bottom-14){
            int yes=MessageBoxW(g_hwnd,L"این رکورد از پروژه حذف شود؟",L"حذف رکورد",MB_YESNO|MB_ICONWARNING|MB_RTLREADING);
            if(yes==IDYES){g_importedRecords.erase(g_importedRecords.begin()+g_selectedRecord);g_selectedRecord=g_importedRecords.empty()?-1:std::min(g_selectedRecord,static_cast<int>(g_importedRecords.size())-1);g_recordOffset=0;g_projectDirty=true;MarkProjectGraphStale();AutoSaveProject();SetStatus(L"رکورد حذف شد.");InvalidateRect(g_hwnd,nullptr,FALSE);}return;
        }
        return;
    }
    if(g_page==PAGE_IMPORT){
        int right=g_width-24;
        if(y>=329&&y<=367&&x>=right-164&&x<=right-18){BrowseImportFile();return;}
        if(y>=329&&y<=367&&x>=right-330&&x<=right-180){ExportImportTemplate();return;}
        if(y>=g_height-114&&y<=g_height-79&&x>=256&&x<402){ApplyImportPage();return;}
        if(y>=g_height-114&&y<=g_height-79&&x>=414&&x<540){SetText(IDC_IMPORT_PATH,L"");g_lastImportPath=L"";SetStatus(L"مسیر فایل ورودی پاک شد.");return;}
        if(y>=g_height-114&&y<=g_height-79&&x>=554&&x<702){ChangePage(PAGE_MANUAL);return;}
        return;
    }
    if(g_page==PAGE_MANUAL){
        int bottom=g_height-68;
        if(y>=bottom-48&&y<=bottom-12&&x>=256&&x<404){SaveManualRecord();return;}
        if(y>=bottom-48&&y<=bottom-12&&x>=416&&x<550){ClearManualRecordForm();return;}
        return;
    }
    if(g_page==PAGE_PROJECTS){
        int w=g_width-264;int right=240+static_cast<int>(w*.60)+12;
        if(x<right||x>g_width-24)return;
        int top=184;
        if(y>=top+75&&y<=top+119){NewProject();return;}
        if(y>=top+131&&y<=top+175){OpenProject();return;}
        if(y>=top+187&&y<=top+231){SaveProject();return;}
        if(y>=top+243&&y<=top+287){SaveProjectAs();return;}
        if(y>=top+299&&y<=top+343){ExportData();return;}
        return;
    }
    if(g_page==PAGE_SETTINGS){
        int right=g_width-24,bottom=g_height-68;
        if(y>=282&&y<=318&&x>=right-144&&x<=right-18){BrowseExportFolder();return;}
        if(y>=bottom-48&&y<=bottom-12&&x>=255&&x<=420){SaveSettingsFromPage();g_graphTopK=g_config.graphNodeLimit;return;}
        if(y>=bottom-48&&y<=bottom-12&&x>=432&&x<=570){
            g_config.defaultExportFolder=L"";g_config.autoSave=true;g_config.confirmClose=true;g_config.showWelcome=true;g_config.startupPage=PAGE_HOME;g_config.graphNodeLimit=1000;g_graphTopK=1000;SendMessageW(GetDlgItem(g_hwnd,IDC_GRAPH_TOPK),CB_SETCURSEL,3,0);
            LoadSettingsToPage();SaveConfig();SetStatus(L"تنظیمات به مقدار پیش‌فرض بازگشت.");return;
        }
        return;
    }
    if(g_page==PAGE_MODELS){
        int left=240,w=g_width-264,half=(w-14)/2;int listLeft=left+half+14;
        bool compact=g_height<875;int panelBottom=compact?450:565;int cardStep=compact?40:55;
        if(x>=listLeft+13&&x<=g_width-32&&y>=264&&y<panelBottom-55){
            int idx=(y-264)/cardStep;
            if(idx>=0&&idx<static_cast<int>(g_config.models.size())&&idx<(panelBottom-264-55)/cardStep){g_selectedModel=idx;UpdateModelFormFromSelection();InvalidateRect(g_hwnd,nullptr,FALSE);return;}
        }
        int formActionTop=398;
        if(y>=formActionTop&&y<=formActionTop+36&&x>=left+14&&x<left+145){SaveModelFromForm();return;}
        if(y>=formActionTop&&y<=formActionTop+36&&x>=left+153&&x<left+286){StartModelCall(1);return;}
        if(y>=formActionTop&&y<=formActionTop+36&&x>=left+294&&x<left+405){ClearModelForm();return;}
        int sendTop=g_height-92,sendBottom=g_height-58;
        if(y>=sendTop&&y<=sendBottom&&x>=left+14&&x<left+180){StartModelCall(2);return;}
        if(y>=(panelBottom-49)&&y<=(panelBottom-14)&&x>=listLeft+13&&x<listLeft+200){
            if(g_selectedModel>=0){g_config.models.erase(g_config.models.begin()+g_selectedModel);g_selectedModel=-1;SaveConfig();ClearModelForm();InvalidateRect(g_hwnd,nullptr,FALSE);}return;
        }
    }
}
static void DispatchMenuCommand(UINT id) {
    switch(id){
    case IDM_NEW_PROJECT:NewProject();break;
    case IDM_OPEN_PROJECT:OpenProject();break;
    case IDM_SAVE_PROJECT:SaveProject();break;
    case IDM_SAVE_AS:SaveProjectAs();break;
    case IDM_IMPORT_DATA:ChangePage(PAGE_IMPORT);BrowseImportFile();break;
    case IDM_EXPORT_DATA:ExportData();break;
    case IDM_ADD_MANUAL:ChangePage(PAGE_MANUAL);break;
    case IDM_SETTINGS:ChangePage(PAGE_SETTINGS);LoadSettingsToPage();break;
    case IDM_HELP:ShowGuide();break;
    case IDM_EXIT:SendMessageW(g_hwnd,WM_CLOSE,0,0);break;
    }
}
static HMENU CreateAppMenu() {
    HMENU bar=CreateMenu(),file=CreatePopupMenu(),data=CreatePopupMenu(),help=CreatePopupMenu();
    AppendMenuW(file,MF_STRING,IDM_NEW_PROJECT,L"پروژهٔ جدید\tCtrl+N");
    AppendMenuW(file,MF_STRING,IDM_OPEN_PROJECT,L"بازکردن پروژه…\tCtrl+O");
    AppendMenuW(file,MF_STRING,IDM_SAVE_PROJECT,L"ذخیرهٔ پروژه\tCtrl+S");
    AppendMenuW(file,MF_STRING,IDM_SAVE_AS,L"ذخیره با نام جدید…");
    AppendMenuW(file,MF_SEPARATOR,0,nullptr);
    AppendMenuW(file,MF_STRING,IDM_EXIT,L"خروج");
    AppendMenuW(data,MF_STRING,IDM_IMPORT_DATA,L"ورود اطلاعات…\tCtrl+I");
    AppendMenuW(data,MF_STRING,IDM_EXPORT_DATA,L"خروجی گرفتن…\tCtrl+E");
    AppendMenuW(data,MF_STRING,IDM_ADD_MANUAL,L"ثبت دستی منبع…");
    AppendMenuW(help,MF_STRING,IDM_SETTINGS,L"تنظیمات برنامه");
    AppendMenuW(help,MF_STRING,IDM_HELP,L"راهنمای صفحهٔ جاری\tF1");
    AppendMenuW(bar,MF_POPUP,reinterpret_cast<UINT_PTR>(file),L"پروژه");
    AppendMenuW(bar,MF_POPUP,reinterpret_cast<UINT_PTR>(data),L"داده‌ها");
    AppendMenuW(bar,MF_POPUP,reinterpret_cast<UINT_PTR>(help),L"راهنما");
    return bar;
}
static LRESULT CALLBACK WndProc(HWND hwnd,UINT msg,WPARAM wp,LPARAM lp) {
    switch(msg){
    case WM_CREATE:{
        g_hwnd=hwnd;CreateFonts();DragAcceptFiles(hwnd,TRUE);
        AddEdit(hwnd,IDC_GRAPH_SEARCH,ES_AUTOHSCROLL);
        AddCombo(hwnd,IDC_GRAPH_TOPK,{L"۱۰۰ گره",L"۲۰۰ گره",L"۵۰۰ گره",L"۱٬۰۰۰ گره"});
        AddCombo(hwnd,IDC_GRAPH_EDGE,{L"۱ سند",L"۲ سند",L"۱۰ سند",L"۲۵ سند",L"۵۰ سند"});
        AddEdit(hwnd,IDC_GRAPH_FROM,ES_AUTOHSCROLL);AddEdit(hwnd,IDC_GRAPH_TO,ES_AUTOHSCROLL);
        AddEdit(hwnd,IDC_GKE_TOKEN,ES_PASSWORD|ES_AUTOHSCROLL);
        AddEdit(hwnd,IDC_MODEL_NAME,ES_AUTOHSCROLL|ES_RIGHT);
        AddCombo(hwnd,IDC_MODEL_PROTOCOL,{L"OpenAI-compatible",L"Anthropic Messages",L"Google Gemini"});
        AddEdit(hwnd,IDC_MODEL_ENDPOINT,ES_AUTOHSCROLL);AddEdit(hwnd,IDC_MODEL_ID,ES_AUTOHSCROLL);
        AddEdit(hwnd,IDC_MODEL_KEY,ES_PASSWORD|ES_AUTOHSCROLL);
        AddEdit(hwnd,IDC_MODEL_PROMPT,ES_MULTILINE|ES_AUTOVSCROLL|WS_VSCROLL|ES_RIGHT);
        AddEdit(hwnd,IDC_MODEL_OUTPUT,ES_MULTILINE|ES_AUTOVSCROLL|WS_VSCROLL|ES_READONLY);
        AddEdit(hwnd,IDC_IMPORT_PATH,ES_AUTOHSCROLL|ES_READONLY);
        AddEdit(hwnd,IDC_IMPORT_NOTES,ES_MULTILINE|ES_AUTOVSCROLL|WS_VSCROLL|ES_READONLY|ES_RIGHT);
        AddEdit(hwnd,IDC_SETTINGS_EXPORT_DIR,ES_AUTOHSCROLL);
        AddCheck(hwnd,IDC_SETTINGS_AUTOSAVE,L"ذخیرهٔ خودکار پروژه پس از ورود داده و تغییرات مهم");
        AddCheck(hwnd,IDC_SETTINGS_CONFIRM,L"پیش از بستن برنامه یا جایگزینی پروژه، تأیید بگیر");
        AddCheck(hwnd,IDC_SETTINGS_WELCOME,L"در هر بار اجرا، صفحهٔ نمای کلی را نشان بده");
        AddCombo(hwnd,IDC_SETTINGS_STARTUP,{L"نمای کلی",L"گراف دانش پایه",L"اطلس تاریخی",L"پوشش منابع",L"ارزیابی شواهد",L"ورود فایل",L"ثبت دستی منبع",L"رکوردهای پروژه",L"گراف پروژه",L"پروژه‌ها",L"مدل‌های هوش مصنوعی",L"تنظیمات"});
        AddCombo(hwnd,IDC_SETTINGS_GRAPH_NODES,{L"۱۰۰ گره",L"۲۰۰ گره",L"۵۰۰ گره",L"۱٬۰۰۰ گره"});
        AddEdit(hwnd,IDC_RECORD_TITLE,ES_AUTOHSCROLL|ES_RIGHT);
        AddEdit(hwnd,IDC_RECORD_AUTHORS,ES_AUTOHSCROLL|ES_RIGHT);
        AddEdit(hwnd,IDC_RECORD_YEAR,ES_AUTOHSCROLL);
        AddCombo(hwnd,IDC_RECORD_TYPE,{L"مقاله",L"کتاب",L"فصل کتاب",L"داده‌مجموعه",L"نسخه / دست‌نوشته",L"گزارش",L"یادداشت / سایر"});
        AddEdit(hwnd,IDC_RECORD_DOI,ES_AUTOHSCROLL);
        AddEdit(hwnd,IDC_RECORD_URL,ES_AUTOHSCROLL);
        AddEdit(hwnd,IDC_RECORD_ABSTRACT,ES_MULTILINE|ES_AUTOVSCROLL|WS_VSCROLL|ES_RIGHT);
        AddEdit(hwnd,IDC_RECORD_SEARCH,ES_AUTOHSCROLL);
        AddEdit(hwnd,IDC_PROJECT_GRAPH_SEARCH,ES_AUTOHSCROLL);
        AddCombo(hwnd,IDC_PROJECT_GRAPH_MIN_EDGE,{L"۱ رکورد",L"۲ رکورد",L"۳ رکورد",L"۵ رکورد",L"۱۰ رکورد"});
        SendMessageW(GetDlgItem(hwnd,IDC_PROJECT_GRAPH_MIN_EDGE),CB_SETCURSEL,0,0);
        AddEdit(hwnd,IDC_RECORD_KEYWORDS,ES_AUTOHSCROLL|ES_RIGHT);
        SendMessageW(GetDlgItem(hwnd,IDC_GRAPH_SEARCH),EM_SETCUEBANNER,TRUE,reinterpret_cast<LPARAM>(L"جست‌وجوی مفهوم..."));
        SendMessageW(GetDlgItem(hwnd,IDC_GRAPH_FROM),EM_SETCUEBANNER,TRUE,reinterpret_cast<LPARAM>(L"از سال"));
        SendMessageW(GetDlgItem(hwnd,IDC_GRAPH_TO),EM_SETCUEBANNER,TRUE,reinterpret_cast<LPARAM>(L"تا سال"));
        SendMessageW(GetDlgItem(hwnd,IDC_GKE_TOKEN),EM_SETCUEBANNER,TRUE,reinterpret_cast<LPARAM>(L"توکن دسترسی GKE"));
        SendMessageW(GetDlgItem(hwnd,IDC_MODEL_NAME),EM_SETCUEBANNER,TRUE,reinterpret_cast<LPARAM>(L"نام دلخواه اتصال"));
        SendMessageW(GetDlgItem(hwnd,IDC_MODEL_ENDPOINT),EM_SETCUEBANNER,TRUE,reinterpret_cast<LPARAM>(L"https://provider.example/v1/chat/completions"));
        SendMessageW(GetDlgItem(hwnd,IDC_MODEL_ID),EM_SETCUEBANNER,TRUE,reinterpret_cast<LPARAM>(L"شناسهٔ مدل"));
        SendMessageW(GetDlgItem(hwnd,IDC_MODEL_KEY),EM_SETCUEBANNER,TRUE,reinterpret_cast<LPARAM>(L"API key"));
        SendMessageW(GetDlgItem(hwnd,IDC_MODEL_PROMPT),EM_SETCUEBANNER,TRUE,reinterpret_cast<LPARAM>(L"پرسش پژوهشی خود را اینجا بنویسید..."));
        SendMessageW(GetDlgItem(hwnd,IDC_RECORD_TITLE),EM_SETCUEBANNER,TRUE,reinterpret_cast<LPARAM>(L"عنوان منبع — الزامی"));
        SendMessageW(GetDlgItem(hwnd,IDC_RECORD_AUTHORS),EM_SETCUEBANNER,TRUE,reinterpret_cast<LPARAM>(L"نام نویسنده / پدیدآورنده"));
        SendMessageW(GetDlgItem(hwnd,IDC_RECORD_DOI),EM_SETCUEBANNER,TRUE,reinterpret_cast<LPARAM>(L"DOI یا شناسهٔ پایدار"));
        SendMessageW(GetDlgItem(hwnd,IDC_RECORD_URL),EM_SETCUEBANNER,TRUE,reinterpret_cast<LPARAM>(L"نشانی اینترنتی منبع"));
        SendMessageW(GetDlgItem(hwnd,IDC_RECORD_ABSTRACT),EM_SETCUEBANNER,TRUE,reinterpret_cast<LPARAM>(L"چکیده، توضیح یا یادداشت پژوهشگر (اختیاری)"));
        SendMessageW(GetDlgItem(hwnd,IDC_RECORD_SEARCH),EM_SETCUEBANNER,TRUE,reinterpret_cast<LPARAM>(L"جست‌وجوی عنوان، نویسنده، DOI، سال یا کلیدواژه..."));
        SendMessageW(GetDlgItem(hwnd,IDC_PROJECT_GRAPH_SEARCH),EM_SETCUEBANNER,TRUE,reinterpret_cast<LPARAM>(L"جست‌وجوی مفهوم در گراف پروژه..."));
        SendMessageW(GetDlgItem(hwnd,IDC_RECORD_KEYWORDS),EM_SETCUEBANNER,TRUE,reinterpret_cast<LPARAM>(L"مثال: general relativity; gravity; spacetime"));
        int graphIndex=g_config.graphNodeLimit==100?0:g_config.graphNodeLimit==200?1:g_config.graphNodeLimit==500?2:3;
        SendMessageW(GetDlgItem(hwnd,IDC_GRAPH_TOPK),CB_SETCURSEL,graphIndex,0);
        SendMessageW(GetDlgItem(hwnd,IDC_GRAPH_EDGE),CB_SETCURSEL,1,0);
        SetText(IDC_GRAPH_SEARCH,L"");SetText(IDC_GRAPH_FROM,L"-600");SetText(IDC_GRAPH_TO,L"2026");SetText(IDC_GKE_TOKEN,L"");
        SetText(IDC_MODEL_ENDPOINT,L"https://api.openai.com/v1/chat/completions");SetText(IDC_MODEL_ID,L"gpt-4o-mini");
        SendMessageW(GetDlgItem(hwnd,IDC_MODEL_PROTOCOL),CB_SETCURSEL,0,0);
        LoadConfig();SetText(IDC_GKE_TOKEN,g_config.gatewayToken);
        if(!g_config.defaultExportFolder.empty())SetText(IDC_SETTINGS_EXPORT_DIR,g_config.defaultExportFolder);
        SetText(IDC_GRAPH_FROM,std::to_wstring(g_config.defaultStartYear));
        SetText(IDC_GRAPH_TO,std::to_wstring(g_config.defaultEndYear));
        SetText(IDC_IMPORT_NOTES,g_importReport);
        LoadSettingsToPage();
        {
            std::wstring recovery=AppFolder()+L"\\AutoSave.gkeproj";
            WIN32_FILE_ATTRIBUTE_DATA autoData{},lastData{};
            bool hasAuto=GetFileAttributesExW(recovery.c_str(),GetFileExInfoStandard,&autoData)!=0;
            bool hasLast=!g_config.lastProject.empty()&&GetFileAttributesExW(g_config.lastProject.c_str(),GetFileExInfoStandard,&lastData)!=0;
            bool autoNewer=hasAuto&&(!hasLast||CompareFileTime(&autoData.ftLastWriteTime,&lastData.ftLastWriteTime)>0);
            if(autoNewer){
                int recover=MessageBoxW(hwnd,L"یک نسخهٔ بازیابی خودکار جدیدتر از آخرین پروژهٔ ذخیره‌شده پیدا شد. آیا آن را بازیابی می‌کنید؟",L"بازیابی پروژه",MB_YESNO|MB_ICONQUESTION|MB_RTLREADING);
                if(recover==IDYES){std::wstring loadError;if(LoadProjectFile(recovery,loadError)){g_currentProject=L"";g_config.lastProject=L"";g_projectDirty=true;g_importReport=L"نسخهٔ بازیابی‌شده بارگذاری شد. برای نگهداری دائمی از «ذخیره با نام جدید» استفاده کنید.";SaveConfig();}}
                else DeleteFileW(recovery.c_str());
            }else if(hasLast){std::wstring loadError;LoadProjectFile(g_config.lastProject,loadError);}
        }
        g_graphTopK=g_config.graphNodeLimit;
        int loadedGraphIndex=g_graphTopK==100?0:g_graphTopK==200?1:g_graphTopK==500?2:3;
        SendMessageW(GetDlgItem(hwnd,IDC_GRAPH_TOPK),CB_SETCURSEL,loadedGraphIndex,0);
        BuildGraphLayout();g_selectedNode=0;
        for(int i=0;i<GKE_NODE_COUNT;i++)if(std::string(GKE_NODES[i].label)=="philosophy"){g_selectedNode=i;break;}
        g_page=g_config.showWelcome?PAGE_HOME:std::max(0,std::min(11,g_config.startupPage));
        LayoutControls();return 0;
    }
    case WM_SIZE:g_width=LOWORD(lp);g_height=HIWORD(lp);LayoutControls();InvalidateRect(hwnd,nullptr,TRUE);return 0;
    case WM_GETMINMAXINFO:{LPMINMAXINFO p=reinterpret_cast<LPMINMAXINFO>(lp);p->ptMinTrackSize.x=1080;p->ptMinTrackSize.y=680;return 0;}
    case WM_PAINT:{PAINTSTRUCT ps;HDC dc=BeginPaint(hwnd,&ps);Paint(dc);EndPaint(hwnd,&ps);return 0;}
    case WM_ERASEBKGND:return 1;
    case WM_CTLCOLOREDIT:{HDC dc=reinterpret_cast<HDC>(wp);SetTextColor(dc,C_TEXT);SetBkColor(dc,RGB(9,18,28));return reinterpret_cast<LRESULT>(g_editBrush);}
    case WM_CTLCOLORLISTBOX:{HDC dc=reinterpret_cast<HDC>(wp);SetTextColor(dc,C_TEXT);SetBkColor(dc,C_PANEL);return reinterpret_cast<LRESULT>(g_editBrush);}
    case WM_COMMAND:{
        int id=LOWORD(wp),notify=HIWORD(wp);
        if(id>=IDM_NEW_PROJECT&&id<=IDM_ADD_MANUAL){DispatchMenuCommand(static_cast<UINT>(id));return 0;}
        if(id==IDC_GRAPH_TOPK&&notify==CBN_SELCHANGE){int i=ComboIndex(id);const int v[]={100,200,500,1000};g_graphTopK=v[std::max(0,std::min(3,i))];InvalidateRect(hwnd,nullptr,FALSE);return 0;}
        if(id==IDC_GRAPH_EDGE&&notify==CBN_SELCHANGE){int i=ComboIndex(id);const int v[]={1,2,10,25,50};g_minEdge=v[std::max(0,std::min(4,i))];InvalidateRect(hwnd,nullptr,FALSE);return 0;}
        if(id==IDC_MODEL_PROTOCOL&&notify==CBN_SELCHANGE){int i=ComboIndex(id);if(i==0){SetText(IDC_MODEL_ENDPOINT,L"https://api.openai.com/v1/chat/completions");SetText(IDC_MODEL_ID,L"gpt-4o-mini");}else if(i==1){SetText(IDC_MODEL_ENDPOINT,L"https://api.anthropic.com/v1/messages");SetText(IDC_MODEL_ID,L"claude-3-5-haiku-latest");}else{SetText(IDC_MODEL_ENDPOINT,L"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent");SetText(IDC_MODEL_ID,L"gemini-2.0-flash");}return 0;}
        if(id==IDC_GRAPH_SEARCH&&notify==EN_CHANGE){auto vis=VisibleNodes();if(!vis.empty()&&std::find(vis.begin(),vis.end(),g_selectedNode)==vis.end())g_selectedNode=vis.front();InvalidateRect(hwnd,nullptr,FALSE);return 0;}
        if(id==IDC_RECORD_SEARCH&&notify==EN_CHANGE){g_recordOffset=0;auto vis=VisibleRecordIndices();if(vis.empty())g_selectedRecord=-1;else if(std::find(vis.begin(),vis.end(),g_selectedRecord)==vis.end())g_selectedRecord=vis.front();InvalidateRect(hwnd,nullptr,FALSE);return 0;}
        if(id==IDC_PROJECT_GRAPH_SEARCH&&notify==EN_CHANGE){auto vis=VisibleProjectGraphNodes();if(vis.empty())g_selectedProjectConcept=-1;else if(std::find(vis.begin(),vis.end(),g_selectedProjectConcept)==vis.end())g_selectedProjectConcept=vis.front();InvalidateRect(hwnd,nullptr,FALSE);return 0;}
        if(id==IDC_PROJECT_GRAPH_MIN_EDGE&&notify==CBN_SELCHANGE){const int thresholds[]={1,2,3,5,10};int i=std::max(0,std::min(4,ComboIndex(IDC_PROJECT_GRAPH_MIN_EDGE)));g_projectGraphMinEdge=thresholds[i];InvalidateRect(hwnd,nullptr,FALSE);return 0;}
        break;
    }
    case WM_LBUTTONUP:HandleClick(GET_X_LPARAM(lp),GET_Y_LPARAM(lp));return 0;
    case WM_KEYDOWN:{
        if(wp==VK_F1){ShowGuide();return 0;}
        if(GetKeyState(VK_CONTROL)&0x8000){
            switch(wp){case 'N':NewProject();return 0;case 'O':OpenProject();return 0;case 'S':SaveProject();return 0;case 'I':ChangePage(PAGE_IMPORT);BrowseImportFile();return 0;case 'E':ExportData();return 0;}
        }
        break;
    }
    case WM_DROPFILES:{
        HDROP drop=reinterpret_cast<HDROP>(wp);UINT count=DragQueryFileW(drop,0xFFFFFFFF,nullptr,0);
        if(count){ChangePage(PAGE_IMPORT);for(UINT i=0;i<count;i++){wchar_t file[MAX_PATH*4]{};DragQueryFileW(drop,i,file,_countof(file));SetText(IDC_IMPORT_PATH,file);ApplyImportPage();}}
        DragFinish(drop);return 0;
    }
    case WM_CLOSE:if(ConfirmPendingChanges(true))DestroyWindow(hwnd);return 0;
    case WM_MOUSEWHEEL:
        if(g_page==PAGE_GRAPH){int d=GET_WHEEL_DELTA_WPARAM(wp);int ix=ComboIndex(IDC_GRAPH_EDGE);ix=std::max(0,std::min(4,ix+(d>0?1:-1)));const int v[]={1,2,10,25,50};g_minEdge=v[ix];SendMessageW(GetDlgItem(hwnd,IDC_GRAPH_EDGE),CB_SETCURSEL,ix,0);InvalidateRect(hwnd,nullptr,FALSE);}
        else if(g_page==PAGE_RECORDS){auto vis=VisibleRecordIndices();int rows=std::max(1,(g_height-218-53-68-54)/35);g_recordOffset=std::max(0,std::min(std::max(0,static_cast<int>(vis.size())-rows),g_recordOffset+(GET_WHEEL_DELTA_WPARAM(wp)>0?-3:3)));InvalidateRect(hwnd,nullptr,FALSE);}
        else if(g_page==PAGE_PROJECT_GRAPH){const int thresholds[]={1,2,3,5,10};int i=0;while(i<4&&thresholds[i]!=g_projectGraphMinEdge)i++;i=std::max(0,std::min(4,i+(GET_WHEEL_DELTA_WPARAM(wp)>0?-1:1)));g_projectGraphMinEdge=thresholds[i];SendMessageW(GetDlgItem(hwnd,IDC_PROJECT_GRAPH_MIN_EDGE),CB_SETCURSEL,i,0);InvalidateRect(hwnd,nullptr,FALSE);}
        return 0;
    case WM_GKE_PROJECT_GRAPH_RESULT:{
        std::unique_ptr<ProjectGraphBuildResult> result(reinterpret_cast<ProjectGraphBuildResult*>(lp));
        g_projectGraphBusy=false;
        if(result->revision!=g_projectRevision){
            g_projectGraphStale=true;
            SetStatus(L"نتیجهٔ محاسبه قدیمی بود؛ پروژه تغییر کرده و باید دوباره بازسازی شود.");
        }else if(!result->error.empty()){
            g_projectGraphStale=true;
            SetStatus(L"ساخت گراف پروژه ناموفق بود: "+result->error);
            MessageBoxW(hwnd,result->error.c_str(),L"ساخت گراف پروژه",MB_OK|MB_ICONERROR|MB_RTLREADING);
        }else{
            g_projectGraphNodes=std::move(result->nodes);
            g_projectGraphEdges=std::move(result->edges);
            g_projectGraphOrder=std::move(result->order);
            g_projectGraphBuiltRevision=result->revision;
            g_projectGraphStale=false;
            g_selectedProjectConcept=g_projectGraphNodes.empty()?-1:0;
            SetStatus(L"گراف پروژه ساخته شد: "+Number(g_projectGraphNodes.size())+L" مفهوم و "+Number(g_projectGraphEdges.size())+L" رابطه.");
        }
        InvalidateRect(hwnd,nullptr,FALSE);return 0;
    }
    case WM_GKE_RESULT:{
        std::unique_ptr<UiResult> r(reinterpret_cast<UiResult*>(lp));g_busy=false;
        if(r->kind==1){SetStatus(L"آزمایش مدل تکمیل شد.");SetText(IDC_MODEL_OUTPUT,L"پاسخ آزمایشی:\r\n"+r->text);}
        else if(r->kind==2){SetStatus(L"پاسخ مدل دریافت شد.");SetText(IDC_MODEL_OUTPUT,r->text);}
        else {SetStatus(L"تحلیل ابری پایان یافت.");MessageBoxW(hwnd,r->text.c_str(),L"نتیجهٔ درگاه GKE",MB_OK|MB_ICONINFORMATION|MB_RTLREADING);}
        InvalidateRect(hwnd,nullptr,FALSE);return 0;
    }
    case WM_DESTROY:
        if(g_projectDirty&&g_config.autoSave)AutoSaveProject();
        SaveConfig();
        if(g_font)DeleteObject(g_font);if(g_fontSmall)DeleteObject(g_fontSmall);if(g_fontBold)DeleteObject(g_fontBold);if(g_fontTitle)DeleteObject(g_fontTitle);if(g_editBrush)DeleteObject(g_editBrush);
        PostQuitMessage(0);return 0;
    }
    return DefWindowProcW(hwnd,msg,wp,lp);
}

int WINAPI wWinMain(HINSTANCE instance,HINSTANCE,LPWSTR,int show) {
    g_instance=instance;INITCOMMONCONTROLSEX ic{sizeof(ic),ICC_STANDARD_CLASSES|ICC_WIN95_CLASSES};InitCommonControlsEx(&ic);
    WNDCLASSEXW wc{};wc.cbSize=sizeof(wc);wc.lpfnWndProc=WndProc;wc.hInstance=instance;wc.hCursor=LoadCursorW(nullptr,IDC_ARROW);wc.hbrBackground=CreateSolidBrush(C_BG);wc.lpszClassName=L"GKENativeWorkspace17";wc.hIcon=LoadIconW(nullptr,IDI_APPLICATION);wc.hIconSm=wc.hIcon;
    if(!RegisterClassExW(&wc))return 1;
    int screenW=GetSystemMetrics(SM_CXSCREEN),screenH=GetSystemMetrics(SM_CYSCREEN);
    int clientW=std::min(1480,std::max(1080,screenW-24));
    int clientH=std::min(930,std::max(680,screenH-76));
    RECT r{0,0,clientW,clientH};AdjustWindowRect(&r,WS_OVERLAPPEDWINDOW,FALSE);
    HWND hwnd=CreateWindowExW(0,wc.lpszClassName,L"unboxDevelopersClub | Global Knowledge Engine — Native Windows 1.8.0",WS_OVERLAPPEDWINDOW|WS_CLIPCHILDREN,CW_USEDEFAULT,CW_USEDEFAULT,r.right-r.left,r.bottom-r.top,nullptr,nullptr,instance,nullptr);
    if(!hwnd)return 2;
    SetMenu(hwnd,CreateAppMenu());DrawMenuBar(hwnd);
    ACCEL accelTable[]={{FVIRTKEY|FCONTROL,'N',IDM_NEW_PROJECT},{FVIRTKEY|FCONTROL,'O',IDM_OPEN_PROJECT},{FVIRTKEY|FCONTROL,'S',IDM_SAVE_PROJECT},{FVIRTKEY|FCONTROL,'I',IDM_IMPORT_DATA},{FVIRTKEY|FCONTROL,'E',IDM_EXPORT_DATA},{FVIRTKEY,VK_F1,IDM_HELP}};
    HACCEL accelerators=CreateAcceleratorTableW(accelTable,_countof(accelTable));
    ShowWindow(hwnd,show);UpdateWindow(hwnd);
    MSG msg;while(GetMessageW(&msg,nullptr,0,0)>0){if(!accelerators||!TranslateAcceleratorW(hwnd,accelerators,&msg)){TranslateMessage(&msg);DispatchMessageW(&msg);}}
    if(accelerators)DestroyAcceleratorTable(accelerators);
    return static_cast<int>(msg.wParam);
}
