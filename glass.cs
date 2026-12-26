// One-shot Windows 10 backdrop helper. No window hooks or resident process.
using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Windows.Forms;
using Microsoft.Win32;

internal static class AerisGlass {
    [StructLayout(LayoutKind.Sequential)]
    struct Accent { internal int State, Flags, Color, Animation; }
    [StructLayout(LayoutKind.Sequential)]
    struct Composition { internal int Attribute; internal IntPtr Data; internal UIntPtr Size; }
    delegate bool Visit(IntPtr hwnd, IntPtr data);
    [DllImport("user32.dll")] static extern bool EnumWindows(Visit visit, IntPtr data);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr hwnd,StringBuilder name,int size);
    [DllImport("user32.dll")] static extern bool SetWindowCompositionAttribute(IntPtr hwnd,ref Composition settings);
    [DllImport("dwmapi.dll")] static extern int DwmIsCompositionEnabled(out bool enabled);

    static int Main(string[] args) {
        try {
            int processId, build;
            if(args.Length!=1 || !int.TryParse(args[0],out processId))return 1;
            string path=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"firefox.exe");
            using(var browser=Process.GetProcessById(processId)){
                if(!String.Equals(browser.MainModule.FileName,path,StringComparison.OrdinalIgnoreCase))return 2;
            }
            if(!int.TryParse((string)Registry.GetValue(@"HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Windows NT\CurrentVersion","CurrentBuild",null),out build)
                || build<10240 || build>=22000)return 3;
            bool enabled;
            if(DwmIsCompositionEnabled(out enabled)!=0 || !enabled || SystemInformation.HighContrast ||
               Object.Equals(Registry.GetValue(@"HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize","EnableTransparency",1),0))return 4;
            // ACCENT_ENABLE_BLURBEHIND, WCA_ACCENT_POLICY. The toolbar supplies the tint.
            var accent=new Accent{State=3};
            int size=Marshal.SizeOf(accent);
            IntPtr memory=Marshal.AllocHGlobal(size);
            bool applied=false;
            try {
                Marshal.StructureToPtr(accent,memory,false);
                EnumWindows(delegate(IntPtr hwnd,IntPtr ignored){
                    uint pid;
                    GetWindowThreadProcessId(hwnd,out pid);
                    if(pid!=processId)return true;
                    var name=new StringBuilder(64);
                    GetClassName(hwnd,name,name.Capacity);
                    if(name.ToString()!="MozillaWindowClass")return true;
                    var settings=new Composition{Attribute=19,Data=memory,Size=(UIntPtr)(uint)size};
                    applied|=SetWindowCompositionAttribute(hwnd,ref settings);
                    return true;
                },IntPtr.Zero);
            } finally { Marshal.FreeHGlobal(memory); }
            return applied?0:5;
        } catch { return 6; }
    }
}
