#target photoshop
// Run in Photoshop: File > Scripts > Browse. All artwork is created locally.
(function () {
  var root = new File($.fileName).parent.parent;
  var art = new Folder(root + '/store/brand'); art.create();
  var icons = new Folder(root + '/extension/icons'); icons.create();
  var oldUnits = app.preferences.rulerUnits;
  var oldDialogs = app.displayDialogs;
  app.preferences.rulerUnits = Units.PIXELS;
  app.displayDialogs = DialogModes.NO;
  try {
    var d = app.documents.add(1024,1024,72,'Now Original - NO AI',NewDocumentMode.RGB,DocumentFill.TRANSPARENT);
    function color(hex) { var c=new SolidColor(); c.rgb.hexValue=hex; return c; }
    function polygon(name, pts, hex) {
      var l=d.artLayers.add(); l.name=name;
      d.selection.select(pts); d.selection.fill(color(hex)); d.selection.deselect(); return l;
    }
    function disk(name,r,hex) {
      var pts=[]; for(var i=0;i<360;i++){var a=i*Math.PI/180;pts.push([512+r*Math.cos(a),512+r*Math.sin(a)]);}
      return polygon(name,pts,hex);
    }
    function text(name,value,size,hex,cx,cy) {
      var l=d.artLayers.add();l.kind=LayerKind.TEXT;l.name=name;
      l.textItem.contents=value;l.textItem.font='Arial-BoldMT';l.textItem.size=size;l.textItem.color=color(hex);
      l.textItem.antiAliasMethod=AntiAlias.SHARP;l.textItem.position=[0,400];
      var b=l.bounds;l.translate(cx-(b[0].as('px')+b[2].as('px'))/2,cy-(b[1].as('px')+b[3].as('px'))/2);return l;
    }
    disk('Red prohibition circle',384,'E6333F');
    disk('Warm white center',308,'FFFDF7');
    text('AI - editable type','AI',370,'182023',512,512);
    var a=-Math.PI/4,dx=Math.cos(a),dy=Math.sin(a),nx=-dy,ny=dx,half=350,w=65;
    polygon('NO diagonal band',[[512-dx*half-nx*w,512-dy*half-ny*w],[512+dx*half-nx*w,512+dy*half-ny*w],[512+dx*half+nx*w,512+dy*half+ny*w],[512-dx*half+nx*w,512-dy*half+ny*w]],'E6333F');
    var no=text('NO - Now Original','NO',142,'FFFFFF',512,512);no.rotate(-45,AnchorPosition.MIDDLECENTER);
    var opts=new PhotoshopSaveOptions();opts.layers=true;opts.embedColorProfile=true;
    d.saveAs(new File(art+'/now-original-icon.psd'),opts,true,Extension.LOWERCASE);
    function png(doc,file){var p=new PNGSaveOptions();p.compression=9;doc.saveAs(file,p,true,Extension.LOWERCASE);}
    png(d,new File(art+'/now-original-icon-1024.png'));
    var sizes=[16,32,48,128];
    for(var j=0;j<sizes.length;j++){var copy=d.duplicate('icon'+sizes[j]);copy.mergeVisibleLayers();copy.resizeImage(UnitValue(sizes[j],'px'),UnitValue(sizes[j],'px'),72,ResampleMethod.BICUBICSHARPER);png(copy,new File(icons+'/icon'+sizes[j]+'.png'));copy.close(SaveOptions.DONOTSAVECHANGES);}
    app.activeDocument=d;
  } finally {app.preferences.rulerUnits=oldUnits;app.displayDialogs=oldDialogs;}
}());
