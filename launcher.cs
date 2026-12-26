using System;
using System.IO;
using System.Diagnostics;
using System.Windows.Forms;
[assembly: System.Reflection.AssemblyTitle("AERIS")]
[assembly: System.Reflection.AssemblyDescription("AERIS Browser")]
[assembly: System.Reflection.AssemblyProduct("AERIS")]
[assembly: System.Reflection.AssemblyVersion("0.7.7.0")]
class Aeris {
    [STAThread] static void Main() {
        string root=AppDomain.CurrentDomain.BaseDirectory;
        string exe=Path.Combine(root,@"build\runtime\firefox.exe");
        string profile=Path.Combine(root,"profile");
        try {
#if PORTABLE
            if(!File.Exists(exe) || !Directory.Exists(profile))
                throw new IOException("Распакуйте весь архив AERIS и запустите AERIS.exe из распакованной папки.");
#else
            if(!File.Exists(exe) || !Directory.Exists(profile))
                throw new IOException("Сначала соберите AERIS командой python build.py");
            var installed=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),@"Mozilla Firefox\firefox.exe");
            if(File.Exists(installed) && FileVersionInfo.GetVersionInfo(installed).FileVersion!=FileVersionInfo.GetVersionInfo(exe).FileVersion){
                if(MessageBox.Show("Изменилась версия движка. Для обновления AERIS нужна новая сборка. Продолжить со старой версией?", "AERIS",MessageBoxButtons.YesNo, MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return;
            }
#endif
            Process.Start(new ProcessStartInfo(exe,"-no-remote -profile \""+profile+"\" -purgecaches"){WorkingDirectory=root,UseShellExecute=false});
        } catch(Exception e){MessageBox.Show(e.Message,"AERIS");}
    }
}
