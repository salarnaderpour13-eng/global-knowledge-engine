#define UNICODE
#define _UNICODE
#define _WIN32_WINNT 0x0601
#define WINVER 0x0601
#include <windows.h>
#include <wininet.h>
#include <wincrypt.h>
#include <shellapi.h>
#include <shlobj.h>
#include <commctrl.h>
#include <string>
#include <vector>
#include <fstream>
#include <sstream>
#include <thread>
#include <algorithm>

#pragma comment(lib, "wininet.lib")
#pragma comment(lib, "crypt32.lib")
#pragma comment(lib, "shell32.lib")

static const wchar_t* DEFAULT_BASE = L"https://gke-mobile.gke-global-knowledge.workers.dev";
static const UINT WM_GKE_STATUS = WM_APP + 10;
static const UINT WM_GKE_DONE = WM_APP + 11;

enum {
  ID_BASE=101, ID_TOKEN, ID_FROM, ID_TO, ID_TOP, ID_MINEDGE, ID_MAXEDGE,
  ID_HEALTH=201, ID_RUN, ID_LATEST, ID_DASH, ID_STATUS=301
};

HWND g_main=nullptr;
HFONT g_font=nullptr, g_titleFont=nullptr;
bool g_busy=false;

struct Settings {
  wchar_t base[512];
  wchar_t fromYear[32];
  wchar_t toYear[32];
  wchar_t topK[32];
  wchar_t minEdge[32];
  wchar_t maxEdges[32];
  DWORD encryptedTokenSize;
};

struct Work {
  HWND hwnd;
  int action;
  std::wstring base, token, fromYear, toYear, topK, minEdge, maxEdges;
};

std::wstring ControlText(HWND h) {
  int n=GetWindowTextLengthW(h);
  std::wstring s((size_t)n+1, L'\0');
  if(n) GetWindowTextW(h, &s[0], n+1);
  s.resize((size_t)n);
  return s;
}
std::string ToUtf8(const std::wstring& s) {
  if(s.empty()) return {};
  int n=WideCharToMultiByte(CP_UTF8,0,s.data(),(int)s.size(),nullptr,0,nullptr,nullptr);
  std::string out((size_t)n,'\0');
  WideCharToMultiByte(CP_UTF8,0,s.data(),(int)s.size(),&out[0],n,nullptr,nullptr);
  return out;
}
std::wstring FromUtf8(const std::string& s) {
  if(s.empty()) return {};
  int n=MultiByteToWideChar(CP_UTF8,0,s.data(),(int)s.size(),nullptr,0);
  std::wstring out((size_t)n,L'\0');
  MultiByteToWideChar(CP_UTF8,0,s.data(),(int)s.size(),&out[0],n);
  return out;
}
std::wstring Trim(std::wstring s) {
  auto a=s.find_first_not_of(L" \t\r\n");
  if(a==std::wstring::npos) return L"";
  auto b=s.find_last_not_of(L" \t\r\n");
  return s.substr(a,b-a+1);
}
std::wstring AppFolder() {
  wchar_t p[MAX_PATH]={0};
  SHGetFolderPathW(nullptr,CSIDL_APPDATA|CSIDL_FLAG_CREATE,nullptr,SHGFP_TYPE_CURRENT,p);
  std::wstring d=p; d+=L"\\unboxDevelopersClub\\GKE";
  CreateDirectoryW((d.substr(0,d.find_last_of(L'\\'))).c_str(),nullptr);
  CreateDirectoryW(d.c_str(),nullptr);
  return d;
}
std::wstring SettingsPath() { return AppFolder()+L"\\settings.dat"; }

void SaveSettings(const Work& w) {
  DATA_BLOB in{},out{};
  in.pbData=(BYTE*)w.token.data();
  in.cbData=(DWORD)(w.token.size()*sizeof(wchar_t));
  if(!CryptProtectData(&in,L"GKE API token",nullptr,nullptr,nullptr,CRYPTPROTECT_UI_FORBIDDEN,&out)) return;
  Settings s{};
  wcsncpy_s(s.base,512,w.base.c_str(),_TRUNCATE);
  wcsncpy_s(s.fromYear,32,w.fromYear.c_str(),_TRUNCATE);
  wcsncpy_s(s.toYear,32,w.toYear.c_str(),_TRUNCATE);
  wcsncpy_s(s.topK,32,w.topK.c_str(),_TRUNCATE);
  wcsncpy_s(s.minEdge,32,w.minEdge.c_str(),_TRUNCATE);
  wcsncpy_s(s.maxEdges,32,w.maxEdges.c_str(),_TRUNCATE);
  s.encryptedTokenSize=out.cbData;
  HANDLE f=CreateFileW(SettingsPath().c_str(),GENERIC_WRITE,0,nullptr,CREATE_ALWAYS,FILE_ATTRIBUTE_NORMAL,nullptr);
  if(f!=INVALID_HANDLE_VALUE) {
    DWORD n=0; WriteFile(f,&s,sizeof(s),&n,nullptr);
    if(n==sizeof(s)) WriteFile(f,out.pbData,out.cbData,&n,nullptr);
    CloseHandle(f);
  }
  LocalFree(out.pbData);
}
void LoadSettings() {
  HANDLE f=CreateFileW(SettingsPath().c_str(),GENERIC_READ,FILE_SHARE_READ,nullptr,OPEN_EXISTING,FILE_ATTRIBUTE_NORMAL,nullptr);
  if(f==INVALID_HANDLE_VALUE) return;
  Settings s{}; DWORD n=0;
  if(!ReadFile(f,&s,sizeof(s),&n,nullptr)||n!=sizeof(s)||s.encryptedTokenSize>16384) {CloseHandle(f);return;}
  std::vector<BYTE> blob(s.encryptedTokenSize);
  if(s.encryptedTokenSize && (!ReadFile(f,blob.data(),s.encryptedTokenSize,&n,nullptr)||n!=s.encryptedTokenSize)) {CloseHandle(f);return;}
  CloseHandle(f);
  SetWindowTextW(GetDlgItem(g_main,ID_BASE),s.base[0]?s.base:DEFAULT_BASE);
  if(s.fromYear[0]) SetWindowTextW(GetDlgItem(g_main,ID_FROM),s.fromYear);
  if(s.toYear[0]) SetWindowTextW(GetDlgItem(g_main,ID_TO),s.toYear);
  if(s.topK[0]) SetWindowTextW(GetDlgItem(g_main,ID_TOP),s.topK);
  if(s.minEdge[0]) SetWindowTextW(GetDlgItem(g_main,ID_MINEDGE),s.minEdge);
  if(s.maxEdges[0]) SetWindowTextW(GetDlgItem(g_main,ID_MAXEDGE),s.maxEdges);
  if(!blob.empty()) {
    DATA_BLOB in{(DWORD)blob.size(),blob.data()},out{};
    if(CryptUnprotectData(&in,nullptr,nullptr,nullptr,nullptr,CRYPTPROTECT_UI_FORBIDDEN,&out)) {
      std::wstring t((wchar_t*)out.pbData,out.cbData/sizeof(wchar_t));
      SetWindowTextW(GetDlgItem(g_main,ID_TOKEN),t.c_str());
      SecureZeroMemory(out.pbData,out.cbData);
      LocalFree(out.pbData);
    }
  }
}

void Status(HWND h,const std::wstring& s) {
  auto p=new std::wstring(s);
  if(!PostMessageW(h,WM_GKE_STATUS,0,(LPARAM)p)) delete p;
}
bool HttpRequest(const std::wstring& url,const std::wstring& method,const std::wstring& token,
                 const std::string& body,std::string& response,DWORD& httpCode,std::wstring& error) {
  URL_COMPONENTS uc{}; uc.dwStructSize=sizeof(uc);
  uc.dwSchemeLength=(DWORD)-1; uc.dwHostNameLength=(DWORD)-1;
  uc.dwUrlPathLength=(DWORD)-1; uc.dwExtraInfoLength=(DWORD)-1;
  if(!InternetCrackUrlW(url.c_str(),0,0,&uc)) {error=L"نشانی سرویس معتبر نیست.";return false;}
  if(uc.nScheme!=INTERNET_SCHEME_HTTPS) {error=L"برای امنیت، فقط نشانی HTTPS پذیرفته می‌شود.";return false;}
  std::wstring host(uc.lpszHostName,uc.dwHostNameLength);
  std::wstring path(uc.lpszUrlPath,uc.dwUrlPathLength);
  if(uc.dwExtraInfoLength) path.append(uc.lpszExtraInfo,uc.dwExtraInfoLength);
  if(path.empty()) path=L"/";
  HINTERNET session=InternetOpenW(L"GKE-Windows/1.2",INTERNET_OPEN_TYPE_PRECONFIG,nullptr,nullptr,0);
  if(!session) {error=L"راه‌اندازی اتصال اینترنت ناموفق بود.";return false;}
  DWORD timeout=20000;
  InternetSetOptionW(session,INTERNET_OPTION_CONNECT_TIMEOUT,&timeout,sizeof(timeout));
  InternetSetOptionW(session,INTERNET_OPTION_RECEIVE_TIMEOUT,&timeout,sizeof(timeout));
  InternetSetOptionW(session,INTERNET_OPTION_SEND_TIMEOUT,&timeout,sizeof(timeout));
  HINTERNET connect=InternetConnectW(session,host.c_str(),uc.nPort,nullptr,nullptr,INTERNET_SERVICE_HTTP,0,0);
  if(!connect) {error=L"اتصال به میزبان برقرار نشد. اینترنت و TLS ویندوز را بررسی کنید.";InternetCloseHandle(session);return false;}
  DWORD flags=INTERNET_FLAG_RELOAD|INTERNET_FLAG_NO_CACHE_WRITE|INTERNET_FLAG_KEEP_CONNECTION;
  if(uc.nScheme==INTERNET_SCHEME_HTTPS) flags|=INTERNET_FLAG_SECURE;
  HINTERNET req=HttpOpenRequestW(connect,method.c_str(),path.c_str(),nullptr,nullptr,nullptr,flags,0);
  if(!req) {error=L"ساخت درخواست HTTP ناموفق بود.";InternetCloseHandle(connect);InternetCloseHandle(session);return false;}
  std::wstring headers=L"Accept: application/json, text/html\r\n";
  if(!token.empty()) headers+=L"Authorization: Bearer "+token+L"\r\n";
  if(method==L"POST") headers+=L"Content-Type: application/json; charset=utf-8\r\n";
  BOOL ok=HttpSendRequestW(req,headers.c_str(),(DWORD)headers.size(),body.empty()?nullptr:(LPVOID)body.data(),(DWORD)body.size());
  if(!ok) {
    error=L"ارسال درخواست امن ناموفق بود. در Windows 7، به‌روزرسانی‌های سیستم و TLS 1.2 لازم است.";
    InternetCloseHandle(req);InternetCloseHandle(connect);InternetCloseHandle(session);return false;
  }
  DWORD sz=sizeof(httpCode);
  HttpQueryInfoW(req,HTTP_QUERY_STATUS_CODE|HTTP_QUERY_FLAG_NUMBER,&httpCode,&sz,nullptr);
  char buf[8192]; DWORD got=0;
  while(InternetReadFile(req,buf,sizeof(buf),&got)&&got) response.append(buf,got);
  InternetCloseHandle(req);InternetCloseHandle(connect);InternetCloseHandle(session);
  if(httpCode>=400) {
    std::wstring detail=FromUtf8(response);
    error=L"سرویس پاسخ خطا داد (HTTP "+std::to_wstring(httpCode)+L"): "+detail.substr(0,500);
    return false;
  }
  return true;
}
std::wstring JsonString(const std::string& j,const std::string& key) {
  std::string k="\""+key+"\""; auto p=j.find(k); if(p==std::string::npos)return L"";
  p=j.find(':',p+k.size()); if(p==std::string::npos)return L"";
  p=j.find('"',p); if(p==std::string::npos)return L"";
  auto e=j.find('"',p+1); if(e==std::string::npos)return L"";
  return FromUtf8(j.substr(p+1,e-p-1));
}
std::wstring JsonValue(const std::string& j,const std::string& key) {
  std::string k="\""+key+"\""; auto p=j.find(k); if(p==std::string::npos)return L"";
  p=j.find(':',p+k.size()); if(p==std::string::npos)return L"";
  p=j.find_first_not_of(" \t\r\n",p+1); if(p==std::string::npos)return L"";
  auto e=j.find_first_of(",}\r\n",p);
  return FromUtf8(j.substr(p,e==std::string::npos?std::string::npos:e-p));
}
void Finish(HWND h,const std::wstring& msg) { Status(h,msg); PostMessageW(h,WM_GKE_DONE,0,0); }

DWORD WINAPI WorkerProc(LPVOID raw) {
  Work* w=(Work*)raw; HWND h=w->hwnd;
  std::wstring base=Trim(w->base); while(!base.empty()&&base.back()==L'/')base.pop_back();
  std::string response; DWORD code=0; std::wstring err;
  if(w->action==ID_HEALTH) {
    Status(h,L"در حال آزمایش اتصال امن…");
    bool ok=HttpRequest(base+L"/api/health",L"GET",L"","",response,code,err);
    Finish(h,ok?L"اتصال برقرار است. پاسخ سرویس: "+FromUtf8(response):err);
  } else if(w->action==ID_DASH) {
    Status(h,L"در حال دریافت داشبورد تاریخی…");
    bool ok=HttpRequest(base+L"/api/historical-presence/dashboard",L"GET",w->token,"",response,code,err);
    if(!ok) {Finish(h,err);delete w;return 0;}
    wchar_t tmp[MAX_PATH]={0}; GetTempPathW(MAX_PATH,tmp);
    std::wstring file=std::wstring(tmp)+L"GKE-Historical-Dashboard.html";
    HANDLE f=CreateFileW(file.c_str(),GENERIC_WRITE,0,nullptr,CREATE_ALWAYS,FILE_ATTRIBUTE_TEMPORARY,nullptr);
    if(f==INVALID_HANDLE_VALUE) {Finish(h,L"ذخیرهٔ موقت داشبورد ناموفق بود.");delete w;return 0;}
    DWORD written=0; WriteFile(f,response.data(),(DWORD)response.size(),&written,nullptr); CloseHandle(f);
    if(written!=response.size()) {Finish(h,L"ذخیرهٔ داشبورد کامل نشد.");delete w;return 0;}
    ShellExecuteW(nullptr,L"open",file.c_str(),nullptr,nullptr,SW_SHOWNORMAL);
    Finish(h,L"داشبورد تاریخی در مرورگر پیش‌فرض باز شد.");
  } else if(w->action==ID_LATEST) {
    Status(h,L"در حال دریافت آخرین شبکهٔ مفاهیم…");
    bool ok=HttpRequest(base+L"/api/network/latest",L"GET",w->token,"",response,code,err);
    if(!ok) {Finish(h,err);delete w;return 0;}
    wchar_t docs[MAX_PATH]={0}; SHGetFolderPathW(nullptr,CSIDL_PERSONAL,nullptr,SHGFP_TYPE_CURRENT,docs);
    std::wstring file=std::wstring(docs)+L"\\GKE-latest-network.json";
    HANDLE f=CreateFileW(file.c_str(),GENERIC_WRITE,0,nullptr,CREATE_ALWAYS,FILE_ATTRIBUTE_NORMAL,nullptr);
    if(f==INVALID_HANDLE_VALUE) {Finish(h,L"ذخیرهٔ فایل شبکه ناموفق بود.");delete w;return 0;}
    DWORD written=0; WriteFile(f,response.data(),(DWORD)response.size(),&written,nullptr); CloseHandle(f);
    if(written!=response.size()) {Finish(h,L"ذخیرهٔ فایل شبکه کامل نشد.");delete w;return 0;}
    ShellExecuteW(nullptr,L"open",file.c_str(),nullptr,nullptr,SW_SHOWNORMAL);
    Finish(h,L"آخرین شبکه دریافت شد و در پوشهٔ Documents ذخیره و باز شد.");
  } else if(w->action==ID_RUN) {
    int a=_wtoi(w->fromYear.c_str()), b=_wtoi(w->toYear.c_str());
    int top=_wtoi(w->topK.c_str()), edge=_wtoi(w->minEdge.c_str()), maxe=_wtoi(w->maxEdges.c_str());
    if(top<1||top>1000||edge<1||maxe<1||maxe>50000||(!w->fromYear.empty()&&!w->toYear.empty()&&a>b)) {
      Finish(h,L"مقادیر نامعتبر است؛ تعداد مفاهیم ۱ تا ۱۰۰۰، سقف ارتباط‌ها ۱ تا ۵۰۰۰۰ و سال شروع ≤ سال پایان باشد.");delete w;return 0;
    }
    std::ostringstream js;
    js<<"{\"top_k\":"<<top<<",\"min_edge_frequency\":"<<edge<<",\"max_edges\":"<<maxe
      <<",\"start_year\":"<<(w->fromYear.empty()?"null":ToUtf8(w->fromYear))
      <<",\"end_year\":"<<(w->toYear.empty()?"null":ToUtf8(w->toYear))<<"}";
    Status(h,L"در حال ثبت درخواست تحلیل…");
    bool ok=HttpRequest(base+L"/api/network",L"POST",w->token,js.str(),response,code,err);
    if(!ok) {Finish(h,err);delete w;return 0;}
    std::wstring job=JsonString(response,"job_id");
    if(job.empty()) {Finish(h,L"شناسهٔ کار از سرویس دریافت نشد: "+FromUtf8(response));delete w;return 0;}
    Status(h,L"درخواست ثبت شد ("+job+L")؛ در انتظار پردازش…");
    for(int i=0;i<90;i++) {
      Sleep(2000);
      std::string poll; DWORD pc=0; std::wstring pe;
      if(!HttpRequest(base+L"/api/jobs/"+job,L"GET",w->token,"",poll,pc,pe)) {
        Status(h,L"در حال انتظار برای پاسخ سرویس… ("+std::to_wstring(i+1)+L"/90)");
        continue;
      }
      std::wstring state=JsonString(poll,"status");
      if(state==L"completed") {
        std::wstring nodes=JsonValue(poll,"node_count"), edges=JsonValue(poll,"edge_count");
        Finish(h,L"تحلیل با موفقیت تکمیل شد. شناسه: "+job+L"\nخلاصه: "+(nodes.empty()?L"—":nodes)+L" گره، "+(edges.empty()?L"—":edges)+L" ارتباط.\nبرای دریافت دادهٔ کامل، «نمایش آخرین شبکه» را انتخاب کنید.");
        delete w;return 0;
      }
      if(state==L"failed") {Finish(h,L"پردازش ناموفق بود: "+JsonString(poll,"error"));delete w;return 0;}
      Status(h,L"وضعیت تحلیل: "+(state.empty()?L"در صف":state)+L" · "+std::to_wstring(i+1)+L"/90");
    }
    Finish(h,L"درخواست در سرویس ثبت شده، اما تا پایان مهلت این پنجره نتیجه‌ای دریافت نشد. بعداً «نمایش آخرین شبکه» را بررسی کنید.");
  }
  delete w; return 0;
}

void AddLabel(HWND h,const wchar_t* text,int x,int y,int width,int height=28) {
  HWND c=CreateWindowExW(WS_EX_RTLREADING,L"STATIC",text,WS_CHILD|WS_VISIBLE|SS_RIGHT|SS_CENTERIMAGE,x,y,width,height,h,nullptr,nullptr,nullptr);
  SendMessageW(c,WM_SETFONT,(WPARAM)g_font,TRUE);
}
HWND AddEdit(HWND h,int id,const wchar_t* value,int x,int y,int width,bool password=false) {
  HWND c=CreateWindowExW(WS_EX_CLIENTEDGE|WS_EX_RTLREADING,L"EDIT",value,WS_CHILD|WS_VISIBLE|ES_AUTOHSCROLL|ES_RIGHT|(password?ES_PASSWORD:0),x,y,width,32,h,(HMENU)(INT_PTR)id,nullptr,nullptr);
  SendMessageW(c,WM_SETFONT,(WPARAM)g_font,TRUE); return c;
}
HWND AddButton(HWND h,int id,const wchar_t* value,int x,int y,int width) {
  HWND c=CreateWindowExW(0,L"BUTTON",value,WS_CHILD|WS_VISIBLE|BS_PUSHBUTTON,x,y,width,42,h,(HMENU)(INT_PTR)id,nullptr,nullptr);
  SendMessageW(c,WM_SETFONT,(WPARAM)g_font,TRUE); return c;
}
void StartAction(int action) {
  if(g_busy)return;
  Work* w=new Work{};
  w->hwnd=g_main; w->action=action;
  w->base=Trim(ControlText(GetDlgItem(g_main,ID_BASE)));
  w->token=ControlText(GetDlgItem(g_main,ID_TOKEN));
  w->fromYear=Trim(ControlText(GetDlgItem(g_main,ID_FROM)));
  w->toYear=Trim(ControlText(GetDlgItem(g_main,ID_TO)));
  w->topK=Trim(ControlText(GetDlgItem(g_main,ID_TOP)));
  w->minEdge=Trim(ControlText(GetDlgItem(g_main,ID_MINEDGE)));
  w->maxEdges=Trim(ControlText(GetDlgItem(g_main,ID_MAXEDGE)));
  if(w->base.empty())w->base=DEFAULT_BASE;
  if(action!=ID_HEALTH && w->token.empty()) {
    MessageBoxW(g_main,L"برای این عملیات، کلید دسترسی API را وارد کنید.",L"GKE",MB_OK|MB_ICONINFORMATION);
    delete w;return;
  }
  SaveSettings(*w);
  g_busy=true;
  EnableWindow(GetDlgItem(g_main,ID_HEALTH),FALSE);
  EnableWindow(GetDlgItem(g_main,ID_RUN),FALSE);
  EnableWindow(GetDlgItem(g_main,ID_LATEST),FALSE);
  EnableWindow(GetDlgItem(g_main,ID_DASH),FALSE);
  Status(g_main,L"در حال آماده‌سازی…");
  HANDLE t=CreateThread(nullptr,0,WorkerProc,w,0,nullptr);
  if(t)CloseHandle(t); else {delete w;g_busy=false;PostMessageW(g_main,WM_GKE_DONE,0,0);Status(g_main,L"شروع عملیات ناموفق بود.");}
}

LRESULT CALLBACK WndProc(HWND h,UINT m,WPARAM wp,LPARAM lp) {
  switch(m) {
    case WM_CREATE: {
      g_main=h;
      g_font=CreateFontW(17,0,0,0,FW_NORMAL,FALSE,FALSE,FALSE,DEFAULT_CHARSET,OUT_DEFAULT_PRECIS,CLIP_DEFAULT_PRECIS,CLEARTYPE_QUALITY,DEFAULT_PITCH|FF_DONTCARE,L"Tahoma");
      g_titleFont=CreateFontW(25,0,0,0,FW_BOLD,FALSE,FALSE,FALSE,DEFAULT_CHARSET,OUT_DEFAULT_PRECIS,CLIP_DEFAULT_PRECIS,CLEARTYPE_QUALITY,DEFAULT_PITCH|FF_DONTCARE,L"Tahoma");
      HWND hero=CreateWindowExW(0,L"STATIC",L"unboxDevelopersClub   |   GLOBAL KNOWLEDGE ENGINE",WS_CHILD|WS_VISIBLE|SS_CENTER|SS_CENTERIMAGE,25,20,790,52,h,nullptr,nullptr,nullptr);
      SendMessageW(hero,WM_SETFONT,(WPARAM)g_titleFont,TRUE);
      HWND sub=CreateWindowExW(WS_EX_RTLREADING,L"STATIC",L"موتور تحلیل دانش جهانی · نسخهٔ ویندوز ۱٫۲",WS_CHILD|WS_VISIBLE|SS_CENTER|SS_CENTERIMAGE,25,76,790,30,h,nullptr,nullptr,nullptr);
      SendMessageW(sub,WM_SETFONT,(WPARAM)g_font,TRUE);
      AddLabel(h,L"نشانی سرویس HTTPS",45,132,195);
      AddEdit(h,ID_BASE,DEFAULT_BASE,250,130,545);
      AddLabel(h,L"کلید دسترسی API",45,180,195);
      AddEdit(h,ID_TOKEN,L"",250,178,545,true);
      AddLabel(h,L"از سال (قبل از میلاد: منفی)",45,245,245);
      AddEdit(h,ID_FROM,L"-600",290,243,120);
      AddLabel(h,L"تا سال",435,245,75);
      AddEdit(h,ID_TO,L"2026",520,243,120);
      AddLabel(h,L"تعداد مفاهیم",45,300,195);
      AddEdit(h,ID_TOP,L"100",250,298,120);
      AddLabel(h,L"حداقل فراوانی ارتباط",435,300,175);
      AddEdit(h,ID_MINEDGE,L"2",620,298,100);
      AddLabel(h,L"سقف ارتباط‌ها",45,355,195);
      AddEdit(h,ID_MAXEDGE,L"5000",250,353,120);
      AddButton(h,ID_HEALTH,L"آزمایش اتصال",45,415,350);
      AddButton(h,ID_RUN,L"ساخت شبکهٔ مفاهیم",445,415,350);
      AddButton(h,ID_LATEST,L"نمایش آخرین شبکه",45,470,350);
      AddButton(h,ID_DASH,L"خط زمانی تاریخی دین، فرهنگ و فلسفه",445,470,350);
      AddLabel(h,L"وضعیت سامانه",45,532,750);
      HWND st=CreateWindowExW(WS_EX_CLIENTEDGE|WS_EX_RTLREADING,L"EDIT",L"آمادهٔ کار؛ ابتدا اتصال را آزمایش کنید.",WS_CHILD|WS_VISIBLE|ES_MULTILINE|ES_READONLY|ES_AUTOVSCROLL|WS_VSCROLL|ES_RIGHT,45,565,750,105,h,(HMENU)(INT_PTR)ID_STATUS,nullptr,nullptr);
      SendMessageW(st,WM_SETFONT,(WPARAM)g_font,TRUE);
      HWND footer=CreateWindowExW(WS_EX_RTLREADING,L"STATIC",L"کلید API فقط با DPAPI در حساب ویندوز جاری رمزنگاری و ذخیره می‌شود.",WS_CHILD|WS_VISIBLE|SS_CENTER|SS_CENTERIMAGE,35,682,770,28,h,nullptr,nullptr,nullptr);
      SendMessageW(footer,WM_SETFONT,(WPARAM)g_font,TRUE);
      LoadSettings();
      return 0;
    }
    case WM_COMMAND:
      switch(LOWORD(wp)) {
        case ID_HEALTH: case ID_RUN: case ID_LATEST: case ID_DASH: StartAction(LOWORD(wp)); return 0;
      }
      break;
    case WM_GKE_STATUS: {
      std::wstring* p=(std::wstring*)lp;
      if(p){SetWindowTextW(GetDlgItem(h,ID_STATUS),p->c_str());delete p;} return 0;
    }
    case WM_GKE_DONE:
      g_busy=false;
      EnableWindow(GetDlgItem(h,ID_HEALTH),TRUE);
      EnableWindow(GetDlgItem(h,ID_RUN),TRUE);
      EnableWindow(GetDlgItem(h,ID_LATEST),TRUE);
      EnableWindow(GetDlgItem(h,ID_DASH),TRUE);
      return 0;
    case WM_DESTROY:
      if(g_font)DeleteObject(g_font); if(g_titleFont)DeleteObject(g_titleFont);
      PostQuitMessage(0); return 0;
  }
  return DefWindowProcW(h,m,wp,lp);
}

int WINAPI wWinMain(HINSTANCE inst,HINSTANCE,LPWSTR,int show) {
  INITCOMMONCONTROLSEX ic{sizeof(ic),ICC_STANDARD_CLASSES}; InitCommonControlsEx(&ic);
  WNDCLASSEXW wc{}; wc.cbSize=sizeof(wc); wc.lpfnWndProc=WndProc; wc.hInstance=inst;
  wc.hCursor=LoadCursor(nullptr,IDC_ARROW); wc.hbrBackground=(HBRUSH)(COLOR_WINDOW+1);
  wc.lpszClassName=L"GKEWindowsApp"; wc.hIcon=LoadIcon(nullptr,IDI_APPLICATION);
  RegisterClassExW(&wc);
  HWND h=CreateWindowExW(WS_EX_APPWINDOW,wc.lpszClassName,L"unboxDevelopersClub | GKE",
    WS_OVERLAPPED|WS_CAPTION|WS_SYSMENU|WS_MINIMIZEBOX, CW_USEDEFAULT,CW_USEDEFAULT,860,770,
    nullptr,nullptr,inst,nullptr);
  if(!h)return 1;
  ShowWindow(h,show); UpdateWindow(h);
  MSG msg;
  while(GetMessageW(&msg,nullptr,0,0)>0){TranslateMessage(&msg);DispatchMessageW(&msg);}
  return (int)msg.wParam;
}
