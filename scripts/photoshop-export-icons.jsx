#target photoshop
(function(){
 var root=new File($.fileName).parent.parent,d=app.activeDocument,old=app.displayDialogs;
 app.displayDialogs=DialogModes.NO;
 try {for(var i=0,s=[16,32,48,128];i<s.length;i++){
  var c=app.open(new File(root+'/store/brand/now-original-icon-1024.png'));
  c.resizeImage(UnitValue(s[i],'px'),UnitValue(s[i],'px'),72,ResampleMethod.BICUBICSHARPER);
  var points=[];for(var k=0;k<180;k++){var a=k*Math.PI/90;points.push([s[i]/2+s[i]*.375*Math.cos(a),s[i]/2+s[i]*.375*Math.sin(a)]);}
  c.selection.select(points,SelectionType.REPLACE,0,true);c.selection.invert();c.selection.clear();c.selection.deselect();
  var p=new PNGSaveOptions();p.compression=9;c.saveAs(new File(root+'/extension/icons/icon'+s[i]+'.png'),p,true,Extension.LOWERCASE);
  c.close(SaveOptions.DONOTSAVECHANGES);
 }}finally{app.displayDialogs=old;app.activeDocument=d;}
}());
