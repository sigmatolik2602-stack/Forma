const pageSizes={a4:[595.28,841.89],letter:[612,792],a5:[419.53,595.28]};
export function richPageSettings(attrs={}) {
  let [width,height]=pageSizes[attrs.pageSize]??pageSizes.a4;
  if(attrs.orientation==='landscape') [width,height]=[height,width];
  const margin={narrow:36,normal:55,wide:72}[attrs.margin]??55;
  return {width,height,margin};
}
