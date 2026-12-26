using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
class AerisIcon {
    static void Main(){
        Directory.CreateDirectory("brand");
        int[] sizes={16,24,32,48,64,128,192,256,384,512,1024};
        foreach(int n in sizes){
            using(var b=new Bitmap(n,n))
            using(var g=Graphics.FromImage(b)){
                g.SmoothingMode=SmoothingMode.AntiAlias;
                g.ScaleTransform(n/64f,n/64f);
                using(var blue=new LinearGradientBrush(new Rectangle(0,0,64,64),Color.FromArgb(106,222,255),Color.FromArgb(67,39,196),65f)){
                    blue.InterpolationColors=new ColorBlend{Colors=new[]{Color.FromArgb(129,233,255),Color.FromArgb(54,118,242),Color.FromArgb(69,42,183)},Positions=new[]{0f,0.54f,1f}};
                    g.FillEllipse(blue,1,1,62,62);
                }
                g.FillPolygon(Brushes.White,new Point[]{new Point(11,48),new Point(32,9),new Point(53,48),new Point(32,37)});
                g.FillPolygon(Brushes.LightSkyBlue,new Point[]{new Point(32,37),new Point(32,9),new Point(53,48)});
                b.Save("brand/icon"+n+".png",ImageFormat.Png);
            }
        }
        using(var file=new BinaryWriter(File.Create("Aeris.ico"))){
            file.Write((short)0);file.Write((short)1);file.Write((short)8);
            int offset=6+8*16;
            for(int i=0;i<8;i++){
                int n=sizes[i],len=(int)new FileInfo("brand/icon"+n+".png").Length;
                file.Write((byte)n);file.Write((byte)n);file.Write((short)0);
                file.Write((short)1);file.Write((short)32);file.Write(len);file.Write(offset);offset+=len;
            }
            for(int i=0;i<8;i++)file.Write(File.ReadAllBytes("brand/icon"+sizes[i]+".png"));
        }
    }
}
