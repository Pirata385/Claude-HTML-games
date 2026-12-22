/* My Boxed Universe. Built from src/ with tools/build.mjs. Contains three.js (MIT, see licenses/). */
(()=>{var wh=0,Rl=1,Ah=2;var ar=1,Eh=2,As=3,Ni=0,ri=1,je=2,cn=0,Es=1,Ts=2,Cl=3,Il=4,Th=5;var Vn=100,Rh=101,Ch=102,Ih=103,Ph=104,Lh=200,Nh=201,Dh=202,Uh=203,Pl=204,Ll=205,Fh=206,Oh=207,Bh=208,kh=209,zh=210,Gh=211,Hh=212,Vh=213,Wh=214,ea=0,ia=1,na=2,ms=3,sa=4,ra=5,aa=6,oa=7,Nl=0,qh=1,Xh=2,Yi=0,Dl=1,Ul=2,Fl=3,Ol=4,Bl=5,kl=6,zl=7;var Gl=300,hn=301,bn=302,or=303,lr=304,gs=1e3,Gi=1001,la=1002,ye=1003,Na=1004;var Hl=1005;var si=1006,Yh=1007;var Wn=1008;var pi=1009,Vl=1010,Wl=1011,Rs=1012,Da=1013,mi=1014,Si=1015,Di=1016,Ua=1017,Fa=1018,qn=1020,ql=35902,Xl=35899,Yl=1021,Zl=1022,gi=1023,Vi=1026,Zi=1027,Kl=1028,Oa=1029,wn=1030,Ba=1031;var ka=1033,cr=33776,hr=33777,ur=33778,fr=33779,za=35840,Ga=35841,Ha=35842,Va=35843,Wa=36196,qa=37492,Xa=37496,Ya=37488,Za=37489,dr=37490,Ka=37491,Ja=37808,$a=37809,ja=37810,Qa=37811,to=37812,eo=37813,io=37814,no=37815,so=37816,ro=37817,ao=37818,oo=37819,lo=37820,co=37821,ho=36492,uo=36494,fo=36495,po=36283,mo=36284,pr=36285,go=36286;var Ws=2300,ca=2301,Qr=2302,Sl=2303,bl=2400,wl=2401,Al=2402;var Zh=3200;var Jl=0,Kh=1,un="",fi="srgb",Bn="srgb-linear",qs="linear",Se="srgb";var ta=7680;var Jh=519,$h=512,jh=513,Qh=514,$l=515,tu=516,eu=517,jl=518,Ql=519,tc=35044,Xn=35048;var mr="300 es",vi=2e3,Xs=2001;function jf(s){for(let t=s.length-1;t>=0;--t)if(s[t]>=65535)return!0;return!1}var Qf={Int8Array,Uint8Array,Uint8ClampedArray,Int16Array,Uint16Array,Int32Array,Uint32Array,Float32Array,Float64Array};typeof Float16Array<"u"&&(Qf.Float16Array=Float16Array);function td(s){return ArrayBuffer.isView(s)&&!(s instanceof DataView)}function Ys(s){return document.createElementNS("http://www.w3.org/1999/xhtml",s)}function iu(){let s=Ys("canvas");return s.style.display="block",s}var Qc={},xs=null;function Zs(...s){let t="THREE."+s.shift();xs?xs("log",t,...s):console.log(t,...s)}function nu(s){let t=s[0];if(typeof t=="string"&&t.startsWith("TSL:")){let e=s[1];e&&e.isStackTrace?s[0]+=" "+e.getLocation():s[1]='Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.'}return s}function Xt(...s){s=nu(s);let t="THREE."+s.shift();if(xs)xs("warn",t,...s);else{let e=s[0];e&&e.isStackTrace?console.warn(e.getError(t)):console.warn(t,...s)}}function Wt(...s){s=nu(s);let t="THREE."+s.shift();if(xs)xs("error",t,...s);else{let e=s[0];e&&e.isStackTrace?console.error(e.getError(t)):console.error(t,...s)}}function Hi(...s){let t=s.join(" ");t in Qc||(Qc[t]=!0,Xt(...s))}function su(s,t,e){return new Promise(function(i,n){function r(){switch(s.clientWaitSync(t,s.SYNC_FLUSH_COMMANDS_BIT,0)){case s.WAIT_FAILED:n();break;case s.TIMEOUT_EXPIRED:setTimeout(r,e);break;default:i()}}setTimeout(r,e)})}var ru={[ea]:ea,[na]:aa,[sa]:sa,[ms]:ra,[ia]:ia,[aa]:na,[oa]:oa,[ra]:ms},Wi=class{addEventListener(t,e){this._listeners===void 0&&(this._listeners={});let i=this._listeners;i[t]===void 0&&(i[t]=[]),i[t].indexOf(e)===-1&&i[t].push(e)}hasEventListener(t,e){let i=this._listeners;return i===void 0?!1:i[t]!==void 0&&i[t].indexOf(e)!==-1}removeEventListener(t,e){let i=this._listeners;if(i===void 0)return;let n=i[t];if(n!==void 0){let r=n.indexOf(e);r!==-1&&n.splice(r,1)}}dispatchEvent(t){let e=this._listeners;if(e===void 0)return;let i=e[t.type];if(i!==void 0){t.target=this;let n=i.slice(0);for(let r=0,a=n.length;r<a;r++)n[r].call(this,t);t.target=null}}},Ke=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"];var Qo=Math.PI/180,ha=180/Math.PI;function Yn(){let s=Math.random()*4294967295|0,t=Math.random()*4294967295|0,e=Math.random()*4294967295|0,i=Math.random()*4294967295|0;return(Ke[s&255]+Ke[s>>8&255]+Ke[s>>16&255]+Ke[s>>24&255]+"-"+Ke[t&255]+Ke[t>>8&255]+"-"+Ke[t>>16&15|64]+Ke[t>>24&255]+"-"+Ke[e&63|128]+Ke[e>>8&255]+"-"+Ke[e>>16&255]+Ke[e>>24&255]+Ke[i&255]+Ke[i>>8&255]+Ke[i>>16&255]+Ke[i>>24&255]).toLowerCase()}function he(s,t,e){return Math.max(t,Math.min(e,s))}function ed(s,t){return(s%t+t)%t}function tl(s,t,e){return(1-e)*s+e*t}function xo(s){return Math.pow(2,Math.floor(Math.log2(s)))}function _o(s){switch(s.constructor){case Uint32Array:return 4294967295;case Uint16Array:return 65535;case Uint8Array:case Uint8ClampedArray:return 255;case Int32Array:return 2147483647;case Int16Array:return 32767;case Int8Array:return 127;default:return}}function au(s,t){if(t.constructor===Float32Array||typeof Float16Array<"u"&&t.constructor===Float16Array)return s;let e=_o(t);if(e===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.max(s/e,-1)}function ou(s,t){if(t.constructor===Float32Array||typeof Float16Array<"u"&&t.constructor===Float16Array)return s;let e=_o(t);if(e===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.round(s*e)}var rc=class rc{constructor(t=0,e=0){this.x=t,this.y=e}get width(){return this.x}set width(t){this.x=t}get height(){return this.y}set height(t){this.y=t}set(t,e){return this.x=t,this.y=e,this}setScalar(t){return this.x=t,this.y=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;default:throw new Error("THREE.Vector2: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;default:throw new Error("THREE.Vector2: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y)}copy(t){return this.x=t.x,this.y=t.y,this}add(t){return this.x+=t.x,this.y+=t.y,this}addScalar(t){return this.x+=t,this.y+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this}subScalar(t){return this.x-=t,this.y-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this}multiply(t){return this.x*=t.x,this.y*=t.y,this}multiplyScalar(t){return this.x*=t,this.y*=t,this}divide(t){return this.x/=t.x,this.y/=t.y,this}divideScalar(t){return this.multiplyScalar(1/t)}applyMatrix3(t){let e=this.x,i=this.y,n=t.elements;return this.x=n[0]*e+n[3]*i+n[6],this.y=n[1]*e+n[4]*i+n[7],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this}clamp(t,e){return this.x=he(this.x,t.x,e.x),this.y=he(this.y,t.y,e.y),this}clampScalar(t,e){return this.x=he(this.x,t,e),this.y=he(this.y,t,e),this}clampLength(t,e){let i=this.length();return this.divideScalar(i||1).multiplyScalar(he(i,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(t){return this.x*t.x+this.y*t.y}cross(t){return this.x*t.y-this.y*t.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let i=this.dot(t)/e;return Math.acos(he(i,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,i=this.y-t.y;return e*e+i*i}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this}lerpVectors(t,e,i){return this.x=t.x+(e.x-t.x)*i,this.y=t.y+(e.y-t.y)*i,this}equals(t){return t.x===this.x&&t.y===this.y}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this}rotateAround(t,e){let i=Math.cos(e),n=Math.sin(e),r=this.x-t.x,a=this.y-t.y;return this.x=r*i-a*n+t.x,this.y=r*n+a*i+t.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}};rc.prototype.isVector2=!0;var le=rc,qi=class{constructor(t=0,e=0,i=0,n=1){this.isQuaternion=!0,this._x=t,this._y=e,this._z=i,this._w=n}static slerpFlat(t,e,i,n,r,a,o){let l=i[n+0],c=i[n+1],h=i[n+2],u=i[n+3],f=r[a+0],m=r[a+1],g=r[a+2],x=r[a+3];if(u!==x||l!==f||c!==m||h!==g){let d=l*f+c*m+h*g+u*x;d<0&&(f=-f,m=-m,g=-g,x=-x,d=-d);let p=1-o;if(d<.9995){let y=Math.acos(d),v=Math.sin(y);p=Math.sin(p*y)/v,o=Math.sin(o*y)/v,l=l*p+f*o,c=c*p+m*o,h=h*p+g*o,u=u*p+x*o}else{l=l*p+f*o,c=c*p+m*o,h=h*p+g*o,u=u*p+x*o;let y=1/Math.sqrt(l*l+c*c+h*h+u*u);l*=y,c*=y,h*=y,u*=y}}t[e]=l,t[e+1]=c,t[e+2]=h,t[e+3]=u}static multiplyQuaternionsFlat(t,e,i,n,r,a){let o=i[n],l=i[n+1],c=i[n+2],h=i[n+3],u=r[a],f=r[a+1],m=r[a+2],g=r[a+3];return t[e]=o*g+h*u+l*m-c*f,t[e+1]=l*g+h*f+c*u-o*m,t[e+2]=c*g+h*m+o*f-l*u,t[e+3]=h*g-o*u-l*f-c*m,t}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get w(){return this._w}set w(t){this._w=t,this._onChangeCallback()}set(t,e,i,n){return this._x=t,this._y=e,this._z=i,this._w=n,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(t){return this._x=t.x,this._y=t.y,this._z=t.z,this._w=t.w,this._onChangeCallback(),this}setFromEuler(t,e=!0){let i=t._x,n=t._y,r=t._z,a=t._order,o=Math.cos,l=Math.sin,c=o(i/2),h=o(n/2),u=o(r/2),f=l(i/2),m=l(n/2),g=l(r/2);switch(a){case"XYZ":this._x=f*h*u+c*m*g,this._y=c*m*u-f*h*g,this._z=c*h*g+f*m*u,this._w=c*h*u-f*m*g;break;case"YXZ":this._x=f*h*u+c*m*g,this._y=c*m*u-f*h*g,this._z=c*h*g-f*m*u,this._w=c*h*u+f*m*g;break;case"ZXY":this._x=f*h*u-c*m*g,this._y=c*m*u+f*h*g,this._z=c*h*g+f*m*u,this._w=c*h*u-f*m*g;break;case"ZYX":this._x=f*h*u-c*m*g,this._y=c*m*u+f*h*g,this._z=c*h*g-f*m*u,this._w=c*h*u+f*m*g;break;case"YZX":this._x=f*h*u+c*m*g,this._y=c*m*u+f*h*g,this._z=c*h*g-f*m*u,this._w=c*h*u-f*m*g;break;case"XZY":this._x=f*h*u-c*m*g,this._y=c*m*u-f*h*g,this._z=c*h*g+f*m*u,this._w=c*h*u+f*m*g;break;default:Xt("Quaternion: .setFromEuler() encountered an unknown order: "+a)}return e===!0&&this._onChangeCallback(),this}setFromAxisAngle(t,e){let i=e/2,n=Math.sin(i);return this._x=t.x*n,this._y=t.y*n,this._z=t.z*n,this._w=Math.cos(i),this._onChangeCallback(),this}setFromRotationMatrix(t){let e=t.elements,i=e[0],n=e[4],r=e[8],a=e[1],o=e[5],l=e[9],c=e[2],h=e[6],u=e[10],f=i+o+u;if(f>0){let m=.5/Math.sqrt(f+1);this._w=.25/m,this._x=(h-l)*m,this._y=(r-c)*m,this._z=(a-n)*m}else if(i>o&&i>u){let m=2*Math.sqrt(1+i-o-u);this._w=(h-l)/m,this._x=.25*m,this._y=(n+a)/m,this._z=(r+c)/m}else if(o>u){let m=2*Math.sqrt(1+o-i-u);this._w=(r-c)/m,this._x=(n+a)/m,this._y=.25*m,this._z=(l+h)/m}else{let m=2*Math.sqrt(1+u-i-o);this._w=(a-n)/m,this._x=(r+c)/m,this._y=(l+h)/m,this._z=.25*m}return this._onChangeCallback(),this}setFromUnitVectors(t,e){let i=t.dot(e)+1;return i<1e-8?(i=0,Math.abs(t.x)>Math.abs(t.z)?(this._x=-t.y,this._y=t.x,this._z=0,this._w=i):(this._x=0,this._y=-t.z,this._z=t.y,this._w=i)):(this._x=t.y*e.z-t.z*e.y,this._y=t.z*e.x-t.x*e.z,this._z=t.x*e.y-t.y*e.x,this._w=i),this.normalize()}angleTo(t){return 2*Math.acos(Math.abs(he(this.dot(t),-1,1)))}rotateTowards(t,e){let i=this.angleTo(t);if(i===0)return this;let n=Math.min(1,e/i);return this.slerp(t,n),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(t){return this._x*t._x+this._y*t._y+this._z*t._z+this._w*t._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let t=this.length();return t===0?(this._x=0,this._y=0,this._z=0,this._w=1):(t=1/t,this._x=this._x*t,this._y=this._y*t,this._z=this._z*t,this._w=this._w*t),this._onChangeCallback(),this}multiply(t){return this.multiplyQuaternions(this,t)}premultiply(t){return this.multiplyQuaternions(t,this)}multiplyQuaternions(t,e){let i=t._x,n=t._y,r=t._z,a=t._w,o=e._x,l=e._y,c=e._z,h=e._w;return this._x=i*h+a*o+n*c-r*l,this._y=n*h+a*l+r*o-i*c,this._z=r*h+a*c+i*l-n*o,this._w=a*h-i*o-n*l-r*c,this._onChangeCallback(),this}slerp(t,e){let i=t._x,n=t._y,r=t._z,a=t._w,o=this.dot(t);o<0&&(i=-i,n=-n,r=-r,a=-a,o=-o);let l=1-e;if(o<.9995){let c=Math.acos(o),h=Math.sin(c);l=Math.sin(l*c)/h,e=Math.sin(e*c)/h,this._x=this._x*l+i*e,this._y=this._y*l+n*e,this._z=this._z*l+r*e,this._w=this._w*l+a*e,this._onChangeCallback()}else this._x=this._x*l+i*e,this._y=this._y*l+n*e,this._z=this._z*l+r*e,this._w=this._w*l+a*e,this.normalize();return this}slerpQuaternions(t,e,i){return this.copy(t).slerp(e,i)}random(){let t=2*Math.PI*Math.random(),e=2*Math.PI*Math.random(),i=Math.random(),n=Math.sqrt(1-i),r=Math.sqrt(i);return this.set(n*Math.sin(t),n*Math.cos(t),r*Math.sin(e),r*Math.cos(e))}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._w===this._w}fromArray(t,e=0){return this._x=t[e],this._y=t[e+1],this._z=t[e+2],this._w=t[e+3],this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._w,t}fromBufferAttribute(t,e){return this._x=t.getX(e),this._y=t.getY(e),this._z=t.getZ(e),this._w=t.getW(e),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},ac=class ac{constructor(t=0,e=0,i=0){this.x=t,this.y=e,this.z=i}set(t,e,i){return i===void 0&&(i=this.z),this.x=t,this.y=e,this.z=i,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;default:throw new Error("THREE.Vector3: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("THREE.Vector3: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this}multiplyVectors(t,e){return this.x=t.x*e.x,this.y=t.y*e.y,this.z=t.z*e.z,this}applyEuler(t){return this.applyQuaternion(th.setFromEuler(t))}applyAxisAngle(t,e){return this.applyQuaternion(th.setFromAxisAngle(t,e))}applyMatrix3(t){let e=this.x,i=this.y,n=this.z,r=t.elements;return this.x=r[0]*e+r[3]*i+r[6]*n,this.y=r[1]*e+r[4]*i+r[7]*n,this.z=r[2]*e+r[5]*i+r[8]*n,this}applyNormalMatrix(t){return this.applyMatrix3(t).normalize()}applyMatrix4(t){let e=this.x,i=this.y,n=this.z,r=t.elements,a=1/(r[3]*e+r[7]*i+r[11]*n+r[15]);return this.x=(r[0]*e+r[4]*i+r[8]*n+r[12])*a,this.y=(r[1]*e+r[5]*i+r[9]*n+r[13])*a,this.z=(r[2]*e+r[6]*i+r[10]*n+r[14])*a,this}applyQuaternion(t){let e=this.x,i=this.y,n=this.z,r=t.x,a=t.y,o=t.z,l=t.w,c=2*(a*n-o*i),h=2*(o*e-r*n),u=2*(r*i-a*e);return this.x=e+l*c+a*u-o*h,this.y=i+l*h+o*c-r*u,this.z=n+l*u+r*h-a*c,this}project(t){return this.applyMatrix4(t.matrixWorldInverse).applyMatrix4(t.projectionMatrix)}unproject(t){return this.applyMatrix4(t.projectionMatrixInverse).applyMatrix4(t.matrixWorld)}transformDirection(t){let e=this.x,i=this.y,n=this.z,r=t.elements;return this.x=r[0]*e+r[4]*i+r[8]*n,this.y=r[1]*e+r[5]*i+r[9]*n,this.z=r[2]*e+r[6]*i+r[10]*n,this.normalize()}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this}divideScalar(t){return this.multiplyScalar(1/t)}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this}clamp(t,e){return this.x=he(this.x,t.x,e.x),this.y=he(this.y,t.y,e.y),this.z=he(this.z,t.z,e.z),this}clampScalar(t,e){return this.x=he(this.x,t,e),this.y=he(this.y,t,e),this.z=he(this.z,t,e),this}clampLength(t,e){let i=this.length();return this.divideScalar(i||1).multiplyScalar(he(i,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this}lerpVectors(t,e,i){return this.x=t.x+(e.x-t.x)*i,this.y=t.y+(e.y-t.y)*i,this.z=t.z+(e.z-t.z)*i,this}cross(t){return this.crossVectors(this,t)}crossVectors(t,e){let i=t.x,n=t.y,r=t.z,a=e.x,o=e.y,l=e.z;return this.x=n*l-r*o,this.y=r*a-i*l,this.z=i*o-n*a,this}projectOnVector(t){let e=t.lengthSq();if(e===0)return this.set(0,0,0);let i=t.dot(this)/e;return this.copy(t).multiplyScalar(i)}projectOnPlane(t){return el.copy(this).projectOnVector(t),this.sub(el)}reflect(t){return this.sub(el.copy(t).multiplyScalar(2*this.dot(t)))}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let i=this.dot(t)/e;return Math.acos(he(i,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,i=this.y-t.y,n=this.z-t.z;return e*e+i*i+n*n}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)+Math.abs(this.z-t.z)}setFromSpherical(t){return this.setFromSphericalCoords(t.radius,t.phi,t.theta)}setFromSphericalCoords(t,e,i){let n=Math.sin(e)*t;return this.x=n*Math.sin(i),this.y=Math.cos(e)*t,this.z=n*Math.cos(i),this}setFromCylindrical(t){return this.setFromCylindricalCoords(t.radius,t.theta,t.y)}setFromCylindricalCoords(t,e,i){return this.x=t*Math.sin(e),this.y=i,this.z=t*Math.cos(e),this}setFromMatrixPosition(t){let e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this}setFromMatrixScale(t){let e=this.setFromMatrixColumn(t,0).length(),i=this.setFromMatrixColumn(t,1).length(),n=this.setFromMatrixColumn(t,2).length();return this.x=e,this.y=i,this.z=n,this}setFromMatrixColumn(t,e){return this.fromArray(t.elements,e*4)}setFromMatrix3Column(t,e){return this.fromArray(t.elements,e*3)}setFromEuler(t){return this.x=t._x,this.y=t._y,this.z=t._z,this}setFromColor(t){return this.x=t.r,this.y=t.g,this.z=t.b,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let t=Math.random()*Math.PI*2,e=Math.random()*2-1,i=Math.sqrt(1-e*e);return this.x=i*Math.cos(t),this.y=e,this.z=i*Math.sin(t),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}};ac.prototype.isVector3=!0;var z=ac,el=new z,th=new qi,oc=class oc{constructor(t,e,i,n,r,a,o,l,c){this.elements=[1,0,0,0,1,0,0,0,1],t!==void 0&&this.set(t,e,i,n,r,a,o,l,c)}set(t,e,i,n,r,a,o,l,c){let h=this.elements;return h[0]=t,h[1]=n,h[2]=o,h[3]=e,h[4]=r,h[5]=l,h[6]=i,h[7]=a,h[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(t){let e=this.elements,i=t.elements;return e[0]=i[0],e[1]=i[1],e[2]=i[2],e[3]=i[3],e[4]=i[4],e[5]=i[5],e[6]=i[6],e[7]=i[7],e[8]=i[8],this}extractBasis(t,e,i){return t.setFromMatrix3Column(this,0),e.setFromMatrix3Column(this,1),i.setFromMatrix3Column(this,2),this}setFromMatrix4(t){let e=t.elements;return this.set(e[0],e[4],e[8],e[1],e[5],e[9],e[2],e[6],e[10]),this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let i=t.elements,n=e.elements,r=this.elements,a=i[0],o=i[3],l=i[6],c=i[1],h=i[4],u=i[7],f=i[2],m=i[5],g=i[8],x=n[0],d=n[3],p=n[6],y=n[1],v=n[4],S=n[7],A=n[2],b=n[5],_=n[8];return r[0]=a*x+o*y+l*A,r[3]=a*d+o*v+l*b,r[6]=a*p+o*S+l*_,r[1]=c*x+h*y+u*A,r[4]=c*d+h*v+u*b,r[7]=c*p+h*S+u*_,r[2]=f*x+m*y+g*A,r[5]=f*d+m*v+g*b,r[8]=f*p+m*S+g*_,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[3]*=t,e[6]*=t,e[1]*=t,e[4]*=t,e[7]*=t,e[2]*=t,e[5]*=t,e[8]*=t,this}determinant(){let t=this.elements,e=t[0],i=t[1],n=t[2],r=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8];return e*a*h-e*o*c-i*r*h+i*o*l+n*r*c-n*a*l}invert(){let t=this.elements,e=t[0],i=t[1],n=t[2],r=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8],u=h*a-o*c,f=o*l-h*r,m=c*r-a*l,g=e*u+i*f+n*m;if(g===0)return this.set(0,0,0,0,0,0,0,0,0);let x=1/g;return t[0]=u*x,t[1]=(n*c-h*i)*x,t[2]=(o*i-n*a)*x,t[3]=f*x,t[4]=(h*e-n*l)*x,t[5]=(n*r-o*e)*x,t[6]=m*x,t[7]=(i*l-c*e)*x,t[8]=(a*e-i*r)*x,this}transpose(){let t,e=this.elements;return t=e[1],e[1]=e[3],e[3]=t,t=e[2],e[2]=e[6],e[6]=t,t=e[5],e[5]=e[7],e[7]=t,this}getNormalMatrix(t){return this.setFromMatrix4(t).invert().transpose()}transposeIntoArray(t){let e=this.elements;return t[0]=e[0],t[1]=e[3],t[2]=e[6],t[3]=e[1],t[4]=e[4],t[5]=e[7],t[6]=e[2],t[7]=e[5],t[8]=e[8],this}setUvTransform(t,e,i,n,r,a,o){let l=Math.cos(r),c=Math.sin(r);return this.set(i*l,i*c,-i*(l*a+c*o)+a+t,-n*c,n*l,-n*(-c*a+l*o)+o+e,0,0,1),this}scale(t,e){return Hi("Matrix3: .scale() is deprecated. Use .makeScale() instead."),this.premultiply(il.makeScale(t,e)),this}rotate(t){return Hi("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."),this.premultiply(il.makeRotation(-t)),this}translate(t,e){return Hi("Matrix3: .translate() is deprecated. Use .makeTranslation() instead."),this.premultiply(il.makeTranslation(t,e)),this}makeTranslation(t,e){return t.isVector2?this.set(1,0,t.x,0,1,t.y,0,0,1):this.set(1,0,t,0,1,e,0,0,1),this}makeRotation(t){let e=Math.cos(t),i=Math.sin(t);return this.set(e,-i,0,i,e,0,0,0,1),this}makeScale(t,e){return this.set(t,0,0,0,e,0,0,0,1),this}equals(t){let e=this.elements,i=t.elements;for(let n=0;n<9;n++)if(e[n]!==i[n])return!1;return!0}fromArray(t,e=0){for(let i=0;i<9;i++)this.elements[i]=t[i+e];return this}toArray(t=[],e=0){let i=this.elements;return t[e]=i[0],t[e+1]=i[1],t[e+2]=i[2],t[e+3]=i[3],t[e+4]=i[4],t[e+5]=i[5],t[e+6]=i[6],t[e+7]=i[7],t[e+8]=i[8],t}clone(){return new this.constructor().fromArray(this.elements)}};oc.prototype.isMatrix3=!0;var Yt=oc,il=new Yt,eh=new Yt().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),ih=new Yt().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function id(){let s={enabled:!0,workingColorSpace:Bn,spaces:{},convert:function(n,r,a){return this.enabled===!1||r===a||!r||!a||(this.spaces[r].transfer===Se&&(n.r=rn(n.r),n.g=rn(n.g),n.b=rn(n.b)),this.spaces[r].primaries!==this.spaces[a].primaries&&(n.applyMatrix3(this.spaces[r].toXYZ),n.applyMatrix3(this.spaces[a].fromXYZ)),this.spaces[a].transfer===Se&&(n.r=ps(n.r),n.g=ps(n.g),n.b=ps(n.b))),n},workingToColorSpace:function(n,r){return this.convert(n,this.workingColorSpace,r)},colorSpaceToWorking:function(n,r){return this.convert(n,r,this.workingColorSpace)},getPrimaries:function(n){return this.spaces[n].primaries},getTransfer:function(n){return n===un?qs:this.spaces[n].transfer},getToneMappingMode:function(n){return this.spaces[n].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(n,r=this.workingColorSpace){return n.fromArray(this.spaces[r].luminanceCoefficients)},define:function(n){Object.assign(this.spaces,n)},_getMatrix:function(n,r,a){return n.copy(this.spaces[a].fromXYZ).multiply(this.spaces[r].toXYZ)},_getDrawingBufferColorSpace:function(n){return this.spaces[n].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(n=this.workingColorSpace){return this.spaces[n].workingColorSpaceConfig.unpackColorSpace}},t=[.64,.33,.3,.6,.15,.06],e=[.2126,.7152,.0722],i=[.3127,.329];return s.define({[Bn]:{primaries:t,whitePoint:i,transfer:qs,toXYZ:eh,fromXYZ:ih,luminanceCoefficients:e,workingColorSpaceConfig:{unpackColorSpace:fi},outputColorSpaceConfig:{drawingBufferColorSpace:fi}},[fi]:{primaries:t,whitePoint:i,transfer:Se,toXYZ:eh,fromXYZ:ih,luminanceCoefficients:e,outputColorSpaceConfig:{drawingBufferColorSpace:fi}}}),s}var re=id();function rn(s){return s<.04045?s*.0773993808:Math.pow(s*.9478672986+.0521327014,2.4)}function ps(s){return s<.0031308?s*12.92:1.055*Math.pow(s,.41666)-.055}var es,ua=class{static getDataURL(t,e="image/png"){if(/^data:/i.test(t.src)||typeof HTMLCanvasElement>"u")return t.src;let i;if(t instanceof HTMLCanvasElement)i=t;else{es===void 0&&(es=Ys("canvas")),es.width=t.width,es.height=t.height;let n=es.getContext("2d");t instanceof ImageData?n.putImageData(t,0,0):n.drawImage(t,0,0,t.width,t.height),i=es}return i.toDataURL(e)}static sRGBToLinear(t){if(typeof HTMLImageElement<"u"&&t instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&t instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&t instanceof ImageBitmap){let e=Ys("canvas");e.width=t.width,e.height=t.height;let i=e.getContext("2d");i.drawImage(t,0,0,t.width,t.height);let n=i.getImageData(0,0,t.width,t.height),r=n.data;for(let a=0;a<r.length;a++)r[a]=rn(r[a]/255)*255;return i.putImageData(n,0,0),e}else if(t.data){let e=t.data.slice(0);for(let i=0;i<e.length;i++)e instanceof Uint8Array||e instanceof Uint8ClampedArray?e[i]=Math.floor(rn(e[i]/255)*255):e[i]=rn(e[i]);return{data:e,width:t.width,height:t.height}}else return Xt("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),t}},nd=0,_s=class{constructor(t=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:nd++}),this.uuid=Yn(),this.data=t,this.dataReady=!0,this.version=0}getSize(t){let e=this.data;return typeof HTMLVideoElement<"u"&&e instanceof HTMLVideoElement?t.set(e.videoWidth,e.videoHeight,0):typeof VideoFrame<"u"&&e instanceof VideoFrame?t.set(e.displayWidth,e.displayHeight,0):e!==null?t.set(e.width||0,e.height||0,e.depth||0):t.set(0,0,0),t}set needsUpdate(t){t===!0&&this.version++}toJSON(t){let e=t===void 0||typeof t=="string";if(!e&&t.images[this.uuid]!==void 0)return t.images[this.uuid];let i={uuid:this.uuid,url:""},n=this.data;if(n!==null){let r;if(Array.isArray(n)){r=[];for(let a=0,o=n.length;a<o;a++)n[a].isDataTexture?r.push(nl(n[a].image)):r.push(nl(n[a]))}else r=nl(n);i.url=r}return e||(t.images[this.uuid]=i),i}};function nl(s){return typeof HTMLImageElement<"u"&&s instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&s instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&s instanceof ImageBitmap?ua.getDataURL(s):s.data?{data:Array.from(s.data),width:s.width,height:s.height,type:s.data.constructor.name}:(Xt("Texture: Unable to serialize Texture."),{})}var sd=0,sl=new z,li=class s extends Wi{constructor(t=s.DEFAULT_IMAGE,e=s.DEFAULT_MAPPING,i=Gi,n=Gi,r=si,a=Wn,o=gi,l=pi,c=s.DEFAULT_ANISOTROPY,h=un){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:sd++}),this.uuid=Yn(),this.name="",this.source=new _s(t),this.mipmaps=[],this.mapping=e,this.channel=0,this.wrapS=i,this.wrapT=n,this.magFilter=r,this.minFilter=a,this.anisotropy=c,this.format=o,this.internalFormat=null,this.type=l,this.offset=new le(0,0),this.repeat=new le(1,1),this.center=new le(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new Yt,this.generateMipmaps=!0,this.mipmapsAutoUpdate=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(t&&t.depth&&t.depth>1),this.pmremVersion=0,this.isPMREMTexture=!1,this.normalized=!1}get width(){return this.source.getSize(sl).x}get height(){return this.source.getSize(sl).y}get depth(){return this.source.getSize(sl).z}get image(){return this.source.data}set image(t){this.source.data=t}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(t){return this.name=t.name,this.source=t.source,this.mipmaps=t.mipmaps.slice(0),this.mapping=t.mapping,this.channel=t.channel,this.wrapS=t.wrapS,this.wrapT=t.wrapT,this.magFilter=t.magFilter,this.minFilter=t.minFilter,this.anisotropy=t.anisotropy,this.format=t.format,this.internalFormat=t.internalFormat,this.type=t.type,this.normalized=t.normalized,this.offset.copy(t.offset),this.repeat.copy(t.repeat),this.center.copy(t.center),this.rotation=t.rotation,this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrix.copy(t.matrix),this.generateMipmaps=t.generateMipmaps,this.mipmapsAutoUpdate=t.mipmapsAutoUpdate,this.premultiplyAlpha=t.premultiplyAlpha,this.flipY=t.flipY,this.unpackAlignment=t.unpackAlignment,this.colorSpace=t.colorSpace,this.renderTarget=t.renderTarget,this.isRenderTargetTexture=t.isRenderTargetTexture,this.isPMREMTexture=t.isPMREMTexture,this.isArrayTexture=t.isArrayTexture,this.userData=JSON.parse(JSON.stringify(t.userData)),this.needsUpdate=!0,this}setValues(t){for(let e in t){let i=t[e];if(i===void 0){Xt(`Texture.setValues(): parameter '${e}' has value of undefined.`);continue}let n=this[e];if(n===void 0){Xt(`Texture.setValues(): property '${e}' does not exist.`);continue}n&&i&&n.isVector2&&i.isVector2||n&&i&&n.isVector3&&i.isVector3||n&&i&&n.isMatrix3&&i.isMatrix3?n.copy(i):this[e]=i}}toJSON(t){let e=t===void 0||typeof t=="string";if(!e&&t.textures[this.uuid]!==void 0)return t.textures[this.uuid];let i={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(t).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,mipmapsAutoUpdate:this.mipmapsAutoUpdate,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(i.userData=this.userData),e||(t.textures[this.uuid]=i),i}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(t){if(this.mapping!==Gl)return t;if(t.applyMatrix3(this.matrix),t.x<0||t.x>1)switch(this.wrapS){case gs:t.x=t.x-Math.floor(t.x);break;case Gi:t.x=t.x<0?0:1;break;case la:Math.abs(Math.floor(t.x)%2)===1?t.x=Math.ceil(t.x)-t.x:t.x=t.x-Math.floor(t.x);break}if(t.y<0||t.y>1)switch(this.wrapT){case gs:t.y=t.y-Math.floor(t.y);break;case Gi:t.y=t.y<0?0:1;break;case la:Math.abs(Math.floor(t.y)%2)===1?t.y=Math.ceil(t.y)-t.y:t.y=t.y-Math.floor(t.y);break}return this.flipY&&(t.y=1-t.y),t}set needsUpdate(t){t===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(t){t===!0&&this.pmremVersion++}};li.DEFAULT_IMAGE=null;li.DEFAULT_MAPPING=Gl;li.DEFAULT_ANISOTROPY=1;var lc=class lc{constructor(t=0,e=0,i=0,n=1){this.x=t,this.y=e,this.z=i,this.w=n}get width(){return this.z}set width(t){this.z=t}get height(){return this.w}set height(t){this.w=t}set(t,e,i,n){return this.x=t,this.y=e,this.z=i,this.w=n,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this.w=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setW(t){return this.w=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;case 3:this.w=e;break;default:throw new Error("THREE.Vector4: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("THREE.Vector4: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this.w=t.w!==void 0?t.w:1,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this.w+=t.w,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this.w+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this.w=t.w+e.w,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this.w+=t.w*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this.w-=t.w,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this.w-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this.w=t.w-e.w,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this.w*=t.w,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this.w*=t,this}applyMatrix4(t){let e=this.x,i=this.y,n=this.z,r=this.w,a=t.elements;return this.x=a[0]*e+a[4]*i+a[8]*n+a[12]*r,this.y=a[1]*e+a[5]*i+a[9]*n+a[13]*r,this.z=a[2]*e+a[6]*i+a[10]*n+a[14]*r,this.w=a[3]*e+a[7]*i+a[11]*n+a[15]*r,this}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this.w/=t.w,this}divideScalar(t){return this.multiplyScalar(1/t)}setAxisAngleFromQuaternion(t){let e=he(t.w,-1,1);this.w=2*Math.acos(e);let i=Math.sqrt(1-e*e);return i<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=t.x/i,this.y=t.y/i,this.z=t.z/i),this}setAxisAngleFromRotationMatrix(t){let e,i,n,r,l=t.elements,c=l[0],h=l[4],u=l[8],f=l[1],m=l[5],g=l[9],x=l[2],d=l[6],p=l[10];if(Math.abs(h-f)<.01&&Math.abs(u-x)<.01&&Math.abs(g-d)<.01){if(Math.abs(h+f)<.1&&Math.abs(u+x)<.1&&Math.abs(g+d)<.1&&Math.abs(c+m+p-3)<.1)return this.set(1,0,0,0),this;e=Math.PI;let v=(c+1)/2,S=(m+1)/2,A=(p+1)/2,b=(h+f)/4,_=(u+x)/4,M=(g+d)/4;return v>S&&v>A?v<.01?(i=0,n=.707106781,r=.707106781):(i=Math.sqrt(v),n=b/i,r=_/i):S>A?S<.01?(i=.707106781,n=0,r=.707106781):(n=Math.sqrt(S),i=b/n,r=M/n):A<.01?(i=.707106781,n=.707106781,r=0):(r=Math.sqrt(A),i=_/r,n=M/r),this.set(i,n,r,e),this}let y=Math.sqrt((d-g)*(d-g)+(u-x)*(u-x)+(f-h)*(f-h));return Math.abs(y)<.001&&(y=1),this.x=(d-g)/y,this.y=(u-x)/y,this.z=(f-h)/y,this.w=Math.acos((c+m+p-1)/2),this}setFromMatrixPosition(t){let e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this.w=e[15],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this.w=Math.min(this.w,t.w),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this.w=Math.max(this.w,t.w),this}clamp(t,e){return this.x=he(this.x,t.x,e.x),this.y=he(this.y,t.y,e.y),this.z=he(this.z,t.z,e.z),this.w=he(this.w,t.w,e.w),this}clampScalar(t,e){return this.x=he(this.x,t,e),this.y=he(this.y,t,e),this.z=he(this.z,t,e),this.w=he(this.w,t,e),this}clampLength(t,e){let i=this.length();return this.divideScalar(i||1).multiplyScalar(he(i,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z+this.w*t.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this.w+=(t.w-this.w)*e,this}lerpVectors(t,e,i){return this.x=t.x+(e.x-t.x)*i,this.y=t.y+(e.y-t.y)*i,this.z=t.z+(e.z-t.z)*i,this.w=t.w+(e.w-t.w)*i,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z&&t.w===this.w}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this.w=t[e+3],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t[e+3]=this.w,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this.w=t.getW(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}};lc.prototype.isVector4=!0;var Me=lc,fa=class extends Wi{constructor(t=1,e=1,i={}){super(),i=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:si,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},i),this.isRenderTarget=!0,this.width=t,this.height=e,this.depth=i.depth,this.scissor=new Me(0,0,t,e),this.scissorTest=!1,this.viewport=new Me(0,0,t,e),this.textures=[];let n=i.count;for(let r=0;r<n;r++)this.textures[r]=new li({width:t,height:e,depth:i.depth}),this.textures[r].isRenderTargetTexture=!0,this.textures[r].renderTarget=this;this._setTextureOptions(i),this.depthBuffer=i.depthBuffer,this.stencilBuffer=i.stencilBuffer,this.resolveColorBuffer=i.resolveColorBuffer,this.resolveDepthBuffer=i.resolveDepthBuffer,this.resolveStencilBuffer=i.resolveStencilBuffer,this.storeMultisampledColorBuffer=i.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=i.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=i.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=i.depthTexture,this.samples=i.samples,this.multiview=i.multiview,this.useArrayDepthTexture=i.useArrayDepthTexture}_setTextureOptions(t={}){let e={minFilter:si,generateMipmaps:!1,flipY:!1,internalFormat:null};t.mapping!==void 0&&(e.mapping=t.mapping),t.wrapS!==void 0&&(e.wrapS=t.wrapS),t.wrapT!==void 0&&(e.wrapT=t.wrapT),t.wrapR!==void 0&&(e.wrapR=t.wrapR),t.magFilter!==void 0&&(e.magFilter=t.magFilter),t.minFilter!==void 0&&(e.minFilter=t.minFilter),t.format!==void 0&&(e.format=t.format),t.type!==void 0&&(e.type=t.type),t.anisotropy!==void 0&&(e.anisotropy=t.anisotropy),t.colorSpace!==void 0&&(e.colorSpace=t.colorSpace),t.flipY!==void 0&&(e.flipY=t.flipY),t.generateMipmaps!==void 0&&(e.generateMipmaps=t.generateMipmaps),t.mipmapsAutoUpdate!==void 0&&(e.mipmapsAutoUpdate=t.mipmapsAutoUpdate),t.internalFormat!==void 0&&(e.internalFormat=t.internalFormat);for(let i=0;i<this.textures.length;i++)this.textures[i].setValues(e)}get texture(){return this.textures[0]}set texture(t){this.textures[0]=t}set depthTexture(t){this._depthTexture!==null&&this._depthTexture.renderTarget===this&&(this._depthTexture.renderTarget=null),t!==null&&t.renderTarget===null&&(t.renderTarget=this),this._depthTexture=t}get depthTexture(){return this._depthTexture}setSize(t,e,i=1){if(this.width!==t||this.height!==e||this.depth!==i){this.width=t,this.height=e,this.depth=i;for(let r=0,a=this.textures.length;r<a;r++){let o=this.textures[r],l=o.images?o.images[0]:o.image;l.width=t,l.height=e,l.depth=i,o.isData3DTexture!==!0&&(o.isArrayTexture=l.depth>1)}let n=this._depthTexture;this.textures.length===0&&n!==null&&n.renderTarget===this&&(n.image.width=t,n.image.height=e,n.image.depth=i),this.dispose()}this.viewport.set(0,0,t,e),this.scissor.set(0,0,t,e)}clone(){return new this.constructor().copy(this)}copy(t){this.width=t.width,this.height=t.height,this.depth=t.depth,this.scissor.copy(t.scissor),this.scissorTest=t.scissorTest,this.viewport.copy(t.viewport),this.textures.length=0;for(let e=0,i=t.textures.length;e<i;e++){this.textures[e]=t.textures[e].clone(),this.textures[e].isRenderTargetTexture=!0,this.textures[e].renderTarget=this;let n=Object.assign({},t.textures[e].image);this.textures[e].source=new _s(n)}if(this.depthBuffer=t.depthBuffer,this.stencilBuffer=t.stencilBuffer,this.resolveColorBuffer=t.resolveColorBuffer,this.resolveDepthBuffer=t.resolveDepthBuffer,this.resolveStencilBuffer=t.resolveStencilBuffer,this.storeMultisampledColorBuffer=t.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=t.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=t.storeMultisampledStencilBuffer,t.depthTexture!==null)if(t.depthTexture.renderTarget===t){let e=t.depthTexture.clone();e.renderTarget=null,this.depthTexture=e}else this.depthTexture=t.depthTexture;else this.depthTexture=null;return this.samples=t.samples,this.multiview=t.multiview,this.useArrayDepthTexture=t.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:"dispose"})}},$e=class extends fa{constructor(t=1,e=1,i={}){super(t,e,i),this.isWebGLRenderTarget=!0}},Ks=class extends li{constructor(t=null,e=1,i=1,n=1){super(null),this.isDataArrayTexture=!0,this.image={data:t,width:e,height:i,depth:n},this.magFilter=ye,this.minFilter=ye,this.wrapR=Gi,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(t){return super.copy(t),this.wrapR=t.wrapR,this}addLayerUpdate(t){this.layerUpdates.add(t)}clearLayerUpdates(){this.layerUpdates.clear()}};var da=class extends li{constructor(t=null,e=1,i=1,n=1){super(null),this.isData3DTexture=!0,this.image={data:t,width:e,height:i,depth:n},this.magFilter=ye,this.minFilter=ye,this.wrapR=Gi,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(t){return super.copy(t),this.wrapR=t.wrapR,this}};var La=class La{constructor(t,e,i,n,r,a,o,l,c,h,u,f,m,g,x,d){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],t!==void 0&&this.set(t,e,i,n,r,a,o,l,c,h,u,f,m,g,x,d)}set(t,e,i,n,r,a,o,l,c,h,u,f,m,g,x,d){let p=this.elements;return p[0]=t,p[4]=e,p[8]=i,p[12]=n,p[1]=r,p[5]=a,p[9]=o,p[13]=l,p[2]=c,p[6]=h,p[10]=u,p[14]=f,p[3]=m,p[7]=g,p[11]=x,p[15]=d,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new La().fromArray(this.elements)}copy(t){let e=this.elements,i=t.elements;return e[0]=i[0],e[1]=i[1],e[2]=i[2],e[3]=i[3],e[4]=i[4],e[5]=i[5],e[6]=i[6],e[7]=i[7],e[8]=i[8],e[9]=i[9],e[10]=i[10],e[11]=i[11],e[12]=i[12],e[13]=i[13],e[14]=i[14],e[15]=i[15],this}copyPosition(t){let e=this.elements,i=t.elements;return e[12]=i[12],e[13]=i[13],e[14]=i[14],this}setFromMatrix3(t){let e=t.elements;return this.set(e[0],e[3],e[6],0,e[1],e[4],e[7],0,e[2],e[5],e[8],0,0,0,0,1),this}extractBasis(t,e,i){return this.determinantAffine()===0?(t.set(1,0,0),e.set(0,1,0),i.set(0,0,1),this):(t.setFromMatrixColumn(this,0),e.setFromMatrixColumn(this,1),i.setFromMatrixColumn(this,2),this)}makeBasis(t,e,i){return this.set(t.x,e.x,i.x,0,t.y,e.y,i.y,0,t.z,e.z,i.z,0,0,0,0,1),this}extractRotation(t){if(t.determinantAffine()===0)return this.identity();let e=this.elements,i=t.elements,n=1/is.setFromMatrixColumn(t,0).length(),r=1/is.setFromMatrixColumn(t,1).length(),a=1/is.setFromMatrixColumn(t,2).length();return e[0]=i[0]*n,e[1]=i[1]*n,e[2]=i[2]*n,e[3]=0,e[4]=i[4]*r,e[5]=i[5]*r,e[6]=i[6]*r,e[7]=0,e[8]=i[8]*a,e[9]=i[9]*a,e[10]=i[10]*a,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromEuler(t){let e=this.elements,i=t.x,n=t.y,r=t.z,a=Math.cos(i),o=Math.sin(i),l=Math.cos(n),c=Math.sin(n),h=Math.cos(r),u=Math.sin(r);if(t.order==="XYZ"){let f=a*h,m=a*u,g=o*h,x=o*u;e[0]=l*h,e[4]=-l*u,e[8]=c,e[1]=m+g*c,e[5]=f-x*c,e[9]=-o*l,e[2]=x-f*c,e[6]=g+m*c,e[10]=a*l}else if(t.order==="YXZ"){let f=l*h,m=l*u,g=c*h,x=c*u;e[0]=f+x*o,e[4]=g*o-m,e[8]=a*c,e[1]=a*u,e[5]=a*h,e[9]=-o,e[2]=m*o-g,e[6]=x+f*o,e[10]=a*l}else if(t.order==="ZXY"){let f=l*h,m=l*u,g=c*h,x=c*u;e[0]=f-x*o,e[4]=-a*u,e[8]=g+m*o,e[1]=m+g*o,e[5]=a*h,e[9]=x-f*o,e[2]=-a*c,e[6]=o,e[10]=a*l}else if(t.order==="ZYX"){let f=a*h,m=a*u,g=o*h,x=o*u;e[0]=l*h,e[4]=g*c-m,e[8]=f*c+x,e[1]=l*u,e[5]=x*c+f,e[9]=m*c-g,e[2]=-c,e[6]=o*l,e[10]=a*l}else if(t.order==="YZX"){let f=a*l,m=a*c,g=o*l,x=o*c;e[0]=l*h,e[4]=x-f*u,e[8]=g*u+m,e[1]=u,e[5]=a*h,e[9]=-o*h,e[2]=-c*h,e[6]=m*u+g,e[10]=f-x*u}else if(t.order==="XZY"){let f=a*l,m=a*c,g=o*l,x=o*c;e[0]=l*h,e[4]=-u,e[8]=c*h,e[1]=f*u+x,e[5]=a*h,e[9]=m*u-g,e[2]=g*u-m,e[6]=o*h,e[10]=x*u+f}return e[3]=0,e[7]=0,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromQuaternion(t){return this.compose(rd,t,ad)}lookAt(t,e,i){let n=this.elements;return hi.subVectors(t,e),hi.lengthSq()===0&&(hi.z=1),hi.normalize(),gn.crossVectors(i,hi),gn.lengthSq()===0&&(Math.abs(i.z)===1?hi.x+=1e-4:hi.z+=1e-4,hi.normalize(),gn.crossVectors(i,hi)),gn.normalize(),Rr.crossVectors(hi,gn),n[0]=gn.x,n[4]=Rr.x,n[8]=hi.x,n[1]=gn.y,n[5]=Rr.y,n[9]=hi.y,n[2]=gn.z,n[6]=Rr.z,n[10]=hi.z,this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let i=t.elements,n=e.elements,r=this.elements,a=i[0],o=i[4],l=i[8],c=i[12],h=i[1],u=i[5],f=i[9],m=i[13],g=i[2],x=i[6],d=i[10],p=i[14],y=i[3],v=i[7],S=i[11],A=i[15],b=n[0],_=n[4],M=n[8],R=n[12],T=n[1],P=n[5],D=n[9],L=n[13],U=n[2],O=n[6],V=n[10],B=n[14],j=n[3],X=n[7],$=n[11],gt=n[15];return r[0]=a*b+o*T+l*U+c*j,r[4]=a*_+o*P+l*O+c*X,r[8]=a*M+o*D+l*V+c*$,r[12]=a*R+o*L+l*B+c*gt,r[1]=h*b+u*T+f*U+m*j,r[5]=h*_+u*P+f*O+m*X,r[9]=h*M+u*D+f*V+m*$,r[13]=h*R+u*L+f*B+m*gt,r[2]=g*b+x*T+d*U+p*j,r[6]=g*_+x*P+d*O+p*X,r[10]=g*M+x*D+d*V+p*$,r[14]=g*R+x*L+d*B+p*gt,r[3]=y*b+v*T+S*U+A*j,r[7]=y*_+v*P+S*O+A*X,r[11]=y*M+v*D+S*V+A*$,r[15]=y*R+v*L+S*B+A*gt,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[4]*=t,e[8]*=t,e[12]*=t,e[1]*=t,e[5]*=t,e[9]*=t,e[13]*=t,e[2]*=t,e[6]*=t,e[10]*=t,e[14]*=t,e[3]*=t,e[7]*=t,e[11]*=t,e[15]*=t,this}determinant(){let t=this.elements,e=t[0],i=t[4],n=t[8],r=t[12],a=t[1],o=t[5],l=t[9],c=t[13],h=t[2],u=t[6],f=t[10],m=t[14],g=t[3],x=t[7],d=t[11],p=t[15],y=l*m-c*f,v=o*m-c*u,S=o*f-l*u,A=a*m-c*h,b=a*f-l*h,_=a*u-o*h;return e*(x*y-d*v+p*S)-i*(g*y-d*A+p*b)+n*(g*v-x*A+p*_)-r*(g*S-x*b+d*_)}determinantAffine(){let t=this.elements,e=t[0],i=t[4],n=t[8],r=t[1],a=t[5],o=t[9],l=t[2],c=t[6],h=t[10];return e*(a*h-o*c)-i*(r*h-o*l)+n*(r*c-a*l)}transpose(){let t=this.elements,e;return e=t[1],t[1]=t[4],t[4]=e,e=t[2],t[2]=t[8],t[8]=e,e=t[6],t[6]=t[9],t[9]=e,e=t[3],t[3]=t[12],t[12]=e,e=t[7],t[7]=t[13],t[13]=e,e=t[11],t[11]=t[14],t[14]=e,this}setPosition(t,e,i){let n=this.elements;return t.isVector3?(n[12]=t.x,n[13]=t.y,n[14]=t.z):(n[12]=t,n[13]=e,n[14]=i),this}invert(){let t=this.elements,e=t[0],i=t[1],n=t[2],r=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8],u=t[9],f=t[10],m=t[11],g=t[12],x=t[13],d=t[14],p=t[15],y=e*o-i*a,v=e*l-n*a,S=e*c-r*a,A=i*l-n*o,b=i*c-r*o,_=n*c-r*l,M=h*x-u*g,R=h*d-f*g,T=h*p-m*g,P=u*d-f*x,D=u*p-m*x,L=f*p-m*d,U=y*L-v*D+S*P+A*T-b*R+_*M;if(U===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let O=1/U;return t[0]=(o*L-l*D+c*P)*O,t[1]=(n*D-i*L-r*P)*O,t[2]=(x*_-d*b+p*A)*O,t[3]=(f*b-u*_-m*A)*O,t[4]=(l*T-a*L-c*R)*O,t[5]=(e*L-n*T+r*R)*O,t[6]=(d*S-g*_-p*v)*O,t[7]=(h*_-f*S+m*v)*O,t[8]=(a*D-o*T+c*M)*O,t[9]=(i*T-e*D-r*M)*O,t[10]=(g*b-x*S+p*y)*O,t[11]=(u*S-h*b-m*y)*O,t[12]=(o*R-a*P-l*M)*O,t[13]=(e*P-i*R+n*M)*O,t[14]=(x*v-g*A-d*y)*O,t[15]=(h*A-u*v+f*y)*O,this}scale(t){let e=this.elements,i=t.x,n=t.y,r=t.z;return e[0]*=i,e[4]*=n,e[8]*=r,e[1]*=i,e[5]*=n,e[9]*=r,e[2]*=i,e[6]*=n,e[10]*=r,e[3]*=i,e[7]*=n,e[11]*=r,this}getMaxScaleOnAxis(){let t=this.elements,e=t[0]*t[0]+t[1]*t[1]+t[2]*t[2],i=t[4]*t[4]+t[5]*t[5]+t[6]*t[6],n=t[8]*t[8]+t[9]*t[9]+t[10]*t[10];return Math.sqrt(Math.max(e,i,n))}makeTranslation(t,e,i){return t.isVector3?this.set(1,0,0,t.x,0,1,0,t.y,0,0,1,t.z,0,0,0,1):this.set(1,0,0,t,0,1,0,e,0,0,1,i,0,0,0,1),this}makeRotationX(t){let e=Math.cos(t),i=Math.sin(t);return this.set(1,0,0,0,0,e,-i,0,0,i,e,0,0,0,0,1),this}makeRotationY(t){let e=Math.cos(t),i=Math.sin(t);return this.set(e,0,i,0,0,1,0,0,-i,0,e,0,0,0,0,1),this}makeRotationZ(t){let e=Math.cos(t),i=Math.sin(t);return this.set(e,-i,0,0,i,e,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(t,e){let i=Math.cos(e),n=Math.sin(e),r=1-i,a=t.x,o=t.y,l=t.z,c=r*a,h=r*o;return this.set(c*a+i,c*o-n*l,c*l+n*o,0,c*o+n*l,h*o+i,h*l-n*a,0,c*l-n*o,h*l+n*a,r*l*l+i,0,0,0,0,1),this}makeScale(t,e,i){return this.set(t,0,0,0,0,e,0,0,0,0,i,0,0,0,0,1),this}makeShear(t,e,i,n,r,a){return this.set(1,i,r,0,t,1,a,0,e,n,1,0,0,0,0,1),this}compose(t,e,i){let n=this.elements,r=e._x,a=e._y,o=e._z,l=e._w,c=r+r,h=a+a,u=o+o,f=r*c,m=r*h,g=r*u,x=a*h,d=a*u,p=o*u,y=l*c,v=l*h,S=l*u,A=i.x,b=i.y,_=i.z;return n[0]=(1-(x+p))*A,n[1]=(m+S)*A,n[2]=(g-v)*A,n[3]=0,n[4]=(m-S)*b,n[5]=(1-(f+p))*b,n[6]=(d+y)*b,n[7]=0,n[8]=(g+v)*_,n[9]=(d-y)*_,n[10]=(1-(f+x))*_,n[11]=0,n[12]=t.x,n[13]=t.y,n[14]=t.z,n[15]=1,this}decompose(t,e,i){let n=this.elements;t.x=n[12],t.y=n[13],t.z=n[14];let r=this.determinantAffine();if(r===0)return i.set(1,1,1),e.identity(),this;let a=is.set(n[0],n[1],n[2]).length(),o=is.set(n[4],n[5],n[6]).length(),l=is.set(n[8],n[9],n[10]).length();r<0&&(a=-a),Ti.copy(this);let c=1/a,h=1/o,u=1/l;return Ti.elements[0]*=c,Ti.elements[1]*=c,Ti.elements[2]*=c,Ti.elements[4]*=h,Ti.elements[5]*=h,Ti.elements[6]*=h,Ti.elements[8]*=u,Ti.elements[9]*=u,Ti.elements[10]*=u,e.setFromRotationMatrix(Ti),i.x=a,i.y=o,i.z=l,this}makePerspective(t,e,i,n,r,a,o=vi,l=!1){let c=this.elements,h=2*r/(e-t),u=2*r/(i-n),f=(e+t)/(e-t),m=(i+n)/(i-n),g,x;if(l)g=r/(a-r),x=a*r/(a-r);else if(o===vi)g=-(a+r)/(a-r),x=-2*a*r/(a-r);else if(o===Xs)g=-a/(a-r),x=-a*r/(a-r);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+o);return c[0]=h,c[4]=0,c[8]=f,c[12]=0,c[1]=0,c[5]=u,c[9]=m,c[13]=0,c[2]=0,c[6]=0,c[10]=g,c[14]=x,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(t,e,i,n,r,a,o=vi,l=!1){let c=this.elements,h=2/(e-t),u=2/(i-n),f=-(e+t)/(e-t),m=-(i+n)/(i-n),g,x;if(l)g=1/(a-r),x=a/(a-r);else if(o===vi)g=-2/(a-r),x=-(a+r)/(a-r);else if(o===Xs)g=-1/(a-r),x=-r/(a-r);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+o);return c[0]=h,c[4]=0,c[8]=0,c[12]=f,c[1]=0,c[5]=u,c[9]=0,c[13]=m,c[2]=0,c[6]=0,c[10]=g,c[14]=x,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(t){let e=this.elements,i=t.elements;for(let n=0;n<16;n++)if(e[n]!==i[n])return!1;return!0}fromArray(t,e=0){for(let i=0;i<16;i++)this.elements[i]=t[i+e];return this}toArray(t=[],e=0){let i=this.elements;return t[e]=i[0],t[e+1]=i[1],t[e+2]=i[2],t[e+3]=i[3],t[e+4]=i[4],t[e+5]=i[5],t[e+6]=i[6],t[e+7]=i[7],t[e+8]=i[8],t[e+9]=i[9],t[e+10]=i[10],t[e+11]=i[11],t[e+12]=i[12],t[e+13]=i[13],t[e+14]=i[14],t[e+15]=i[15],t}};La.prototype.isMatrix4=!0;var ve=La,is=new z,Ti=new ve,rd=new z(0,0,0),ad=new z(1,1,1),gn=new z,Rr=new z,hi=new z,nh=new ve,sh=new qi,vs=class s{constructor(t=0,e=0,i=0,n=s.DEFAULT_ORDER){this.isEuler=!0,this._x=t,this._y=e,this._z=i,this._order=n}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get order(){return this._order}set order(t){this._order=t,this._onChangeCallback()}set(t,e,i,n=this._order){return this._x=t,this._y=e,this._z=i,this._order=n,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(t){return this._x=t._x,this._y=t._y,this._z=t._z,this._order=t._order,this._onChangeCallback(),this}setFromRotationMatrix(t,e=this._order,i=!0){let n=t.elements,r=n[0],a=n[4],o=n[8],l=n[1],c=n[5],h=n[9],u=n[2],f=n[6],m=n[10];switch(e){case"XYZ":this._y=Math.asin(he(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(-h,m),this._z=Math.atan2(-a,r)):(this._x=Math.atan2(f,c),this._z=0);break;case"YXZ":this._x=Math.asin(-he(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(o,m),this._z=Math.atan2(l,c)):(this._y=Math.atan2(-u,r),this._z=0);break;case"ZXY":this._x=Math.asin(he(f,-1,1)),Math.abs(f)<.9999999?(this._y=Math.atan2(-u,m),this._z=Math.atan2(-a,c)):(this._y=0,this._z=Math.atan2(l,r));break;case"ZYX":this._y=Math.asin(-he(u,-1,1)),Math.abs(u)<.9999999?(this._x=Math.atan2(f,m),this._z=Math.atan2(l,r)):(this._x=0,this._z=Math.atan2(-a,c));break;case"YZX":this._z=Math.asin(he(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-h,c),this._y=Math.atan2(-u,r)):(this._x=0,this._y=Math.atan2(o,m));break;case"XZY":this._z=Math.asin(-he(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(f,c),this._y=Math.atan2(o,r)):(this._x=Math.atan2(-h,m),this._y=0);break;default:Xt("Euler: .setFromRotationMatrix() encountered an unknown order: "+e)}return this._order=e,i===!0&&this._onChangeCallback(),this}setFromQuaternion(t,e,i){return nh.makeRotationFromQuaternion(t),this.setFromRotationMatrix(nh,e,i)}setFromVector3(t,e=this._order){return this.set(t.x,t.y,t.z,e)}reorder(t){return sh.setFromEuler(this),this.setFromQuaternion(sh,t)}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._order===this._order}fromArray(t){return this._x=t[0],this._y=t[1],this._z=t[2],t[3]!==void 0&&(this._order=t[3]),this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._order,t}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};vs.DEFAULT_ORDER="XYZ";var Js=class{constructor(){this.mask=1}set(t){this.mask=(1<<t|0)>>>0}enable(t){this.mask|=1<<t|0}enableAll(){this.mask=-1}toggle(t){this.mask^=1<<t|0}disable(t){this.mask&=~(1<<t|0)}disableAll(){this.mask=0}test(t){return(this.mask&t.mask)!==0}isEnabled(t){return(this.mask&(1<<t|0))!==0}},od=0,rh=new z,ns=new qi,Qi=new ve,Cr=new z,zs=new z,ld=new z,cd=new qi,ah=new z(1,0,0),oh=new z(0,1,0),lh=new z(0,0,1),ch={type:"added"},hd={type:"removed"},ss={type:"childadded",child:null},rl={type:"childremoved",child:null},al=!0,ol=!0,an=class s extends Wi{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:od++}),this.uuid=Yn(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=s.DEFAULT_UP.clone();let t=new z,e=new vs,i=new qi,n=new z(1,1,1);function r(){i.setFromEuler(e,!1)}function a(){e.setFromQuaternion(i,void 0,!1)}e._onChange(r),i._onChange(a),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:t},rotation:{configurable:!0,enumerable:!0,value:e},quaternion:{configurable:!0,enumerable:!0,value:i},scale:{configurable:!0,enumerable:!0,value:n},modelViewMatrix:{value:new ve},normalMatrix:{value:new Yt}}),this.matrix=new ve,this.matrixWorld=new ve,this.matrixAutoUpdate=al,this.matrixWorldAutoUpdate=ol,this.matrixWorldNeedsUpdate=!1,this.layers=new Js,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(t){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(t),this.matrix.decompose(this.position,this.quaternion,this.scale),this.pivot!==null&&this.position.copy(this.pivot).applyMatrix4(this.matrix).sub(this.pivot)}applyQuaternion(t){return this.quaternion.premultiply(t),this}setRotationFromAxisAngle(t,e){this.quaternion.setFromAxisAngle(t,e)}setRotationFromEuler(t){this.quaternion.setFromEuler(t,!0)}setRotationFromMatrix(t){this.quaternion.setFromRotationMatrix(t)}setRotationFromQuaternion(t){this.quaternion.copy(t)}rotateOnAxis(t,e){return ns.setFromAxisAngle(t,e),this.quaternion.multiply(ns),this}rotateOnWorldAxis(t,e){return ns.setFromAxisAngle(t,e),this.quaternion.premultiply(ns),this}rotateX(t){return this.rotateOnAxis(ah,t)}rotateY(t){return this.rotateOnAxis(oh,t)}rotateZ(t){return this.rotateOnAxis(lh,t)}translateOnAxis(t,e){return rh.copy(t).applyQuaternion(this.quaternion),this.position.add(rh.multiplyScalar(e)),this}translateX(t){return this.translateOnAxis(ah,t)}translateY(t){return this.translateOnAxis(oh,t)}translateZ(t){return this.translateOnAxis(lh,t)}localToWorld(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(this.matrixWorld)}worldToLocal(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(Qi.copy(this.matrixWorld).invert())}lookAt(t,e,i){t.isVector3?Cr.copy(t):Cr.set(t,e,i);let n=this.parent;this.updateWorldMatrix(!0,!1),zs.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?Qi.lookAt(zs,Cr,this.up):Qi.lookAt(Cr,zs,this.up),this.quaternion.setFromRotationMatrix(Qi),n&&(Qi.extractRotation(n.matrixWorld),ns.setFromRotationMatrix(Qi),this.quaternion.premultiply(ns.invert()))}add(t){if(arguments.length>1){for(let e=0;e<arguments.length;e++)this.add(arguments[e]);return this}return t===this?(Wt("Object3D.add: object can't be added as a child of itself.",t),this):(t&&t.isObject3D?(t.removeFromParent(),t.parent=this,this.children.push(t),t.dispatchEvent(ch),ss.child=t,this.dispatchEvent(ss),ss.child=null):Wt("Object3D.add: object not an instance of THREE.Object3D.",t),this)}remove(t){if(arguments.length>1){for(let i=0;i<arguments.length;i++)this.remove(arguments[i]);return this}let e=this.children.indexOf(t);return e!==-1&&(t.parent=null,this.children.splice(e,1),t.dispatchEvent(hd),rl.child=t,this.dispatchEvent(rl),rl.child=null),this}removeFromParent(){let t=this.parent;return t!==null&&t.remove(this),this}clear(){return this.remove(...this.children)}attach(t){return this.updateWorldMatrix(!0,!1),Qi.copy(this.matrixWorld).invert(),t.parent!==null&&(t.parent.updateWorldMatrix(!0,!1),Qi.multiply(t.parent.matrixWorld)),t.applyMatrix4(Qi),t.removeFromParent(),t.parent=this,this.children.push(t),t.updateWorldMatrix(!1,!0),t.dispatchEvent(ch),ss.child=t,this.dispatchEvent(ss),ss.child=null,this}getObjectById(t){return this.getObjectByProperty("id",t)}getObjectByName(t){return this.getObjectByProperty("name",t)}getObjectByProperty(t,e){if(this[t]===e)return this;for(let i=0,n=this.children.length;i<n;i++){let a=this.children[i].getObjectByProperty(t,e);if(a!==void 0)return a}}getObjectsByProperty(t,e,i=[]){this[t]===e&&i.push(this);let n=this.children;for(let r=0,a=n.length;r<a;r++)n[r].getObjectsByProperty(t,e,i);return i}getWorldPosition(t){return this.updateWorldMatrix(!0,!1),t.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(zs,t,ld),t}getWorldScale(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(zs,cd,t),t}getWorldDirection(t){this.updateWorldMatrix(!0,!1);let e=this.matrixWorld.elements;return t.set(e[8],e[9],e[10]).normalize()}raycast(){}intersectsFrustum(){return!0}traverse(t){t(this);let e=this.children;for(let i=0,n=e.length;i<n;i++)e[i].traverse(t)}traverseVisible(t){if(this.visible===!1)return;t(this);let e=this.children;for(let i=0,n=e.length;i<n;i++)e[i].traverseVisible(t)}traverseAncestors(t){let e=this.parent;e!==null&&(t(e),e.traverseAncestors(t))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let t=this.pivot;if(t!==null){let e=t.x,i=t.y,n=t.z,r=this.matrix.elements;r[12]+=e-r[0]*e-r[4]*i-r[8]*n,r[13]+=i-r[1]*e-r[5]*i-r[9]*n,r[14]+=n-r[2]*e-r[6]*i-r[10]*n}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(t){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||t)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,t=!0);let e=this.children;for(let i=0,n=e.length;i<n;i++)e[i].updateMatrixWorld(t)}updateWorldMatrix(t,e,i=!1){let n=this.parent;if(t===!0&&n!==null&&n.updateWorldMatrix(!0,!1)===!0&&(i=!0),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||i)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,i=!0),e===!0){let r=this.children;for(let a=0,o=r.length;a<o;a++)r[a].updateWorldMatrix(!1,!0,i)}return i}toJSON(t){let e=t===void 0||typeof t=="string",i={};e&&(t={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},i.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});let n={};n.uuid=this.uuid,n.type=this.type,n.name=this.name,n.castShadow=this.castShadow,n.receiveShadow=this.receiveShadow,n.visible=this.visible,n.frustumCulled=this.frustumCulled,n.renderOrder=this.renderOrder,n.static=this.static,n.matrixAutoUpdate=this.matrixAutoUpdate,n.matrixWorldAutoUpdate=this.matrixWorldAutoUpdate,Object.keys(this.userData).length>0&&(n.userData=this.userData),n.layers=this.layers.mask,n.matrix=this.matrix.toArray(),n.up=this.up.toArray(),this.pivot!==null&&(n.pivot=this.pivot.toArray()),this.morphTargetDictionary!==void 0&&(n.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(n.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isMesh&&(n.count=this.count),this.isInstancedMesh&&(n.type="InstancedMesh",n.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(n.instanceColor=this.instanceColor.toJSON()),this.morphTexture!==null&&(n.morphTexture=this.morphTexture.toJSON(t))),this.isBatchedMesh&&(n.type="BatchedMesh",n.perObjectFrustumCulled=this.perObjectFrustumCulled,n.sortObjects=this.sortObjects,n.drawRanges=this._drawRanges,n.reservedRanges=this._reservedRanges,n.geometryInfo=this._geometryInfo.map(o=>({...o,boundingBox:o.boundingBox?o.boundingBox.toJSON():void 0,boundingSphere:o.boundingSphere?o.boundingSphere.toJSON():void 0})),n.instanceInfo=this._instanceInfo.map(o=>({...o})),n.availableInstanceIds=this._availableInstanceIds.slice(),n.availableGeometryIds=this._availableGeometryIds.slice(),n.nextIndexStart=this._nextIndexStart,n.nextVertexStart=this._nextVertexStart,n.geometryCount=this._geometryCount,n.maxInstanceCount=this._maxInstanceCount,n.maxVertexCount=this._maxVertexCount,n.maxIndexCount=this._maxIndexCount,n.geometryInitialized=this._geometryInitialized,n.matricesTexture=this._matricesTexture.toJSON(t),n.indirectTexture=this._indirectTexture.toJSON(t),this._colorsTexture!==null&&(n.colorsTexture=this._colorsTexture.toJSON(t)),this.boundingSphere!==null&&(n.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(n.boundingBox=this.boundingBox.toJSON()));function r(o,l){return o[l.uuid]===void 0&&(o[l.uuid]=l.toJSON(t)),l.uuid}if(this.isScene)this.background&&(this.background.isColor?n.background=this.background.toJSON():this.background.isTexture&&(n.background=this.background.toJSON(t).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(n.environment=this.environment.toJSON(t).uuid);else if(this.isMesh||this.isLine||this.isPoints){n.geometry=r(t.geometries,this.geometry);let o=this.geometry.parameters;if(o!==void 0&&o.shapes!==void 0){let l=o.shapes;if(Array.isArray(l))for(let c=0,h=l.length;c<h;c++){let u=l[c];r(t.shapes,u)}else r(t.shapes,l)}}if(this.isSkinnedMesh&&(n.bindMode=this.bindMode,n.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(r(t.skeletons,this.skeleton),n.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let o=[];for(let l=0,c=this.material.length;l<c;l++)o.push(r(t.materials,this.material[l]));n.material=o}else n.material=r(t.materials,this.material);if(this.children.length>0){n.children=[];for(let o=0;o<this.children.length;o++)n.children.push(this.children[o].toJSON(t).object)}if(this.animations.length>0){n.animations=[];for(let o=0;o<this.animations.length;o++){let l=this.animations[o];n.animations.push(r(t.animations,l))}}if(e){let o=a(t.geometries),l=a(t.materials),c=a(t.textures),h=a(t.images),u=a(t.shapes),f=a(t.skeletons),m=a(t.animations),g=a(t.nodes);o.length>0&&(i.geometries=o),l.length>0&&(i.materials=l),c.length>0&&(i.textures=c),h.length>0&&(i.images=h),u.length>0&&(i.shapes=u),f.length>0&&(i.skeletons=f),m.length>0&&(i.animations=m),g.length>0&&(i.nodes=g)}return i.object=n,i;function a(o){let l=[];for(let c in o){let h=o[c];delete h.metadata,l.push(h)}return l}}clone(t){return new this.constructor().copy(this,t)}copy(t,e=!0){if(this.name=t.name,this.up.copy(t.up),this.position.copy(t.position),this.rotation.order=t.rotation.order,this.quaternion.copy(t.quaternion),this.scale.copy(t.scale),this.pivot=t.pivot!==null?t.pivot.clone():null,this.matrix.copy(t.matrix),this.matrixWorld.copy(t.matrixWorld),this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrixWorldAutoUpdate=t.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=t.matrixWorldNeedsUpdate,this.layers.mask=t.layers.mask,this.visible=t.visible,this.castShadow=t.castShadow,this.receiveShadow=t.receiveShadow,this.frustumCulled=t.frustumCulled,this.renderOrder=t.renderOrder,this.static=t.static,this.animations=t.animations.slice(),this.userData=JSON.parse(JSON.stringify(t.userData)),e===!0)for(let i=0;i<t.children.length;i++){let n=t.children[i];this.add(n.clone())}return this}dispose(){this.dispatchEvent({type:"dispose"})}static get DEFAULT_MATRIX_AUTO_UPDATE(){return Hi('Object3D: "DEFAULT_MATRIX_AUTO_UPDATE" has been deprecated. Set "matrixAutoUpdate" per object instead.'),al}static set DEFAULT_MATRIX_AUTO_UPDATE(t){Hi('Object3D: "DEFAULT_MATRIX_AUTO_UPDATE" has been deprecated. Set "matrixAutoUpdate" per object instead.'),al=t}static get DEFAULT_MATRIX_WORLD_AUTO_UPDATE(){return Hi('Object3D: "DEFAULT_MATRIX_WORLD_AUTO_UPDATE" has been deprecated. Set "matrixWorldAutoUpdate" per object instead.'),ol}static set DEFAULT_MATRIX_WORLD_AUTO_UPDATE(t){Hi('Object3D: "DEFAULT_MATRIX_WORLD_AUTO_UPDATE" has been deprecated. Set "matrixWorldAutoUpdate" per object instead.'),ol=t}};an.DEFAULT_UP=new z(0,1,0);var Oe=class extends an{constructor(){super(),this.isGroup=!0,this.type="Group"}},ud={type:"move"},ys=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new Oe,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new Oe,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new z,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new z),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new Oe,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new z,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new z,this._grip.eventsEnabled=!1),this._grip}dispatchEvent(t){return this._targetRay!==null&&this._targetRay.dispatchEvent(t),this._grip!==null&&this._grip.dispatchEvent(t),this._hand!==null&&this._hand.dispatchEvent(t),this}connect(t){if(t&&t.hand){let e=this._hand;if(e)for(let i of t.hand.values())this._getHandJoint(e,i)}return this.dispatchEvent({type:"connected",data:t}),this}disconnect(t){return this.dispatchEvent({type:"disconnected",data:t}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(t,e,i){let n=null,r=null,a=null,o=this._targetRay,l=this._grip,c=this._hand;if(t&&e.session.visibilityState!=="visible-blurred"){if(c&&t.hand){a=!0;for(let x of t.hand.values()){let d=e.getJointPose(x,i),p=this._getHandJoint(c,x);d!==null&&(p.matrix.fromArray(d.transform.matrix),p.matrix.decompose(p.position,p.quaternion,p.scale),p.matrixWorldNeedsUpdate=!0,p.jointRadius=d.radius),p.visible=d!==null}let h=c.joints["index-finger-tip"],u=c.joints["thumb-tip"],f=h.position.distanceTo(u.position),m=.02,g=.005;c.inputState.pinching&&f>m+g?(c.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:t.handedness,target:this})):!c.inputState.pinching&&f<=m-g&&(c.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:t.handedness,target:this}))}else l!==null&&t.gripSpace&&(r=e.getPose(t.gripSpace,i),r!==null&&(l.matrix.fromArray(r.transform.matrix),l.matrix.decompose(l.position,l.quaternion,l.scale),l.matrixWorldNeedsUpdate=!0,r.linearVelocity?(l.hasLinearVelocity=!0,l.linearVelocity.copy(r.linearVelocity)):l.hasLinearVelocity=!1,r.angularVelocity?(l.hasAngularVelocity=!0,l.angularVelocity.copy(r.angularVelocity)):l.hasAngularVelocity=!1,l.eventsEnabled&&l.dispatchEvent({type:"gripUpdated",data:t,target:this})));o!==null&&(n=e.getPose(t.targetRaySpace,i),n===null&&r!==null&&(n=r),n!==null&&(o.matrix.fromArray(n.transform.matrix),o.matrix.decompose(o.position,o.quaternion,o.scale),o.matrixWorldNeedsUpdate=!0,n.linearVelocity?(o.hasLinearVelocity=!0,o.linearVelocity.copy(n.linearVelocity)):o.hasLinearVelocity=!1,n.angularVelocity?(o.hasAngularVelocity=!0,o.angularVelocity.copy(n.angularVelocity)):o.hasAngularVelocity=!1,this.dispatchEvent(ud)))}return o!==null&&(o.visible=n!==null),l!==null&&(l.visible=r!==null),c!==null&&(c.visible=a!==null),this}_getHandJoint(t,e){if(t.joints[e.jointName]===void 0){let i=new Oe;i.matrixAutoUpdate=!1,i.visible=!1,t.joints[e.jointName]=i,t.add(i)}return t.joints[e.jointName]}},lu={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},Ri={h:0,s:0,l:0},Nn={h:0,s:0,l:0};function ll(s,t,e){return e<0&&(e+=1),e>1&&(e-=1),e<1/6?s+(t-s)*6*e:e<1/2?t:e<2/3?s+(t-s)*6*(2/3-e):s}var me=class{constructor(t,e,i){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(t,e,i)}set(t,e,i){if(e===void 0&&i===void 0){let n=t;n&&n.isColor?this.copy(n):typeof n=="number"?this.setHex(n):typeof n=="string"&&this.setStyle(n)}else this.setRGB(t,e,i);return this}setScalar(t){return this.r=t,this.g=t,this.b=t,this}setHex(t,e=fi){return t=Math.floor(t),this.r=(t>>16&255)/255,this.g=(t>>8&255)/255,this.b=(t&255)/255,re.colorSpaceToWorking(this,e),this}setRGB(t,e,i,n=re.workingColorSpace){return this.r=t,this.g=e,this.b=i,re.colorSpaceToWorking(this,n),this}setHSL(t,e,i,n=re.workingColorSpace){if(t=ed(t,1),e=he(e,0,1),i=he(i,0,1),e===0)this.r=this.g=this.b=i;else{let r=i<=.5?i*(1+e):i+e-i*e,a=2*i-r;this.r=ll(a,r,t+1/3),this.g=ll(a,r,t),this.b=ll(a,r,t-1/3)}return re.colorSpaceToWorking(this,n),this}setStyle(t,e=fi){function i(r){r!==void 0&&parseFloat(r)<1&&Xt("Color: Alpha component of "+t+" will be ignored.")}let n;if(n=/^(\w+)\(([^\)]*)\)/.exec(t)){let r,a=n[1],o=n[2];switch(a){case"rgb":case"rgba":if(r=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return i(r[4]),this.setRGB(Math.min(255,parseInt(r[1],10))/255,Math.min(255,parseInt(r[2],10))/255,Math.min(255,parseInt(r[3],10))/255,e);if(r=/^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return i(r[4]),this.setRGB(Math.min(100,parseFloat(r[1]))/100,Math.min(100,parseFloat(r[2]))/100,Math.min(100,parseFloat(r[3]))/100,e);break;case"hsl":case"hsla":if(r=/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return i(r[4]),this.setHSL(parseFloat(r[1])/360,parseFloat(r[2])/100,parseFloat(r[3])/100,e);break;default:Xt("Color: Unknown color model "+t)}}else if(n=/^\#([A-Fa-f\d]+)$/.exec(t)){let r=n[1],a=r.length;if(a===3)return this.setRGB(parseInt(r.charAt(0),16)/15,parseInt(r.charAt(1),16)/15,parseInt(r.charAt(2),16)/15,e);if(a===6)return this.setHex(parseInt(r,16),e);Xt("Color: Invalid hex color "+t)}else if(t&&t.length>0)return this.setColorName(t,e);return this}setColorName(t,e=fi){let i=lu[t.toLowerCase()];return i!==void 0?this.setHex(i,e):Xt("Color: Unknown color "+t),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(t){return this.r=t.r,this.g=t.g,this.b=t.b,this}copySRGBToLinear(t){return this.r=rn(t.r),this.g=rn(t.g),this.b=rn(t.b),this}copyLinearToSRGB(t){return this.r=ps(t.r),this.g=ps(t.g),this.b=ps(t.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(t=fi){return re.workingToColorSpace(Je.copy(this),t),Math.round(he(Je.r*255,0,255))*65536+Math.round(he(Je.g*255,0,255))*256+Math.round(he(Je.b*255,0,255))}getHexString(t=fi){return("000000"+this.getHex(t).toString(16)).slice(-6)}getHSL(t,e=re.workingColorSpace){re.workingToColorSpace(Je.copy(this),e);let i=Je.r,n=Je.g,r=Je.b,a=Math.max(i,n,r),o=Math.min(i,n,r),l,c,h=(o+a)/2;if(o===a)l=0,c=0;else{let u=a-o;switch(c=h<=.5?u/(a+o):u/(2-a-o),a){case i:l=(n-r)/u+(n<r?6:0);break;case n:l=(r-i)/u+2;break;case r:l=(i-n)/u+4;break}l/=6}return t.h=l,t.s=c,t.l=h,t}getRGB(t,e=re.workingColorSpace){return re.workingToColorSpace(Je.copy(this),e),t.r=Je.r,t.g=Je.g,t.b=Je.b,t}getStyle(t=fi){re.workingToColorSpace(Je.copy(this),t);let e=Je.r,i=Je.g,n=Je.b;return t!==fi?`color(${t} ${e.toFixed(3)} ${i.toFixed(3)} ${n.toFixed(3)})`:`rgb(${Math.round(e*255)},${Math.round(i*255)},${Math.round(n*255)})`}offsetHSL(t,e,i){return this.getHSL(Ri),this.setHSL(Ri.h+t,Ri.s+e,Ri.l+i)}add(t){return this.r+=t.r,this.g+=t.g,this.b+=t.b,this}addColors(t,e){return this.r=t.r+e.r,this.g=t.g+e.g,this.b=t.b+e.b,this}addScalar(t){return this.r+=t,this.g+=t,this.b+=t,this}sub(t){return this.r=Math.max(0,this.r-t.r),this.g=Math.max(0,this.g-t.g),this.b=Math.max(0,this.b-t.b),this}multiply(t){return this.r*=t.r,this.g*=t.g,this.b*=t.b,this}multiplyScalar(t){return this.r*=t,this.g*=t,this.b*=t,this}lerp(t,e){return this.r+=(t.r-this.r)*e,this.g+=(t.g-this.g)*e,this.b+=(t.b-this.b)*e,this}lerpColors(t,e,i){return this.r=t.r+(e.r-t.r)*i,this.g=t.g+(e.g-t.g)*i,this.b=t.b+(e.b-t.b)*i,this}lerpHSL(t,e){this.getHSL(Ri),t.getHSL(Nn),Ri.s===0&&(Ri.h=Nn.h),Nn.s===0&&(Nn.h=Ri.h);let i=tl(Ri.h,Nn.h,e),n=tl(Ri.s,Nn.s,e),r=tl(Ri.l,Nn.l,e);return this.setHSL(i,n,r),this}setFromVector3(t){return this.r=t.x,this.g=t.y,this.b=t.z,this}applyMatrix3(t){let e=this.r,i=this.g,n=this.b,r=t.elements;return this.r=r[0]*e+r[3]*i+r[6]*n,this.g=r[1]*e+r[4]*i+r[7]*n,this.b=r[2]*e+r[5]*i+r[8]*n,this}equals(t){return t.r===this.r&&t.g===this.g&&t.b===this.b}fromArray(t,e=0){return this.r=t[e],this.g=t[e+1],this.b=t[e+2],this}toArray(t=[],e=0){return t[e]=this.r,t[e+1]=this.g,t[e+2]=this.b,t}fromBufferAttribute(t,e){return this.r=t.getX(e),this.g=t.getY(e),this.b=t.getZ(e),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},Je=new me;me.NAMES=lu;var Ci=new z,tn=new z,cl=new z,en=new z,rs=new z,as=new z,hh=new z,hl=new z,ul=new z,fl=new z,dl=new Me,pl=new Me,ml=new Me,$s=class s{constructor(t=new z,e=new z,i=new z){this.a=t,this.b=e,this.c=i}static getNormal(t,e,i,n){n.subVectors(i,e),Ci.subVectors(t,e),n.cross(Ci);let r=n.lengthSq();return r>0?n.multiplyScalar(1/Math.sqrt(r)):n.set(0,0,0)}static getBarycoord(t,e,i,n,r){Ci.subVectors(n,e),tn.subVectors(i,e),cl.subVectors(t,e);let a=Ci.dot(Ci),o=Ci.dot(tn),l=Ci.dot(cl),c=tn.dot(tn),h=tn.dot(cl),u=a*c-o*o;if(u===0)return r.set(0,0,0),null;let f=1/u,m=(c*l-o*h)*f,g=(a*h-o*l)*f;return r.set(1-m-g,g,m)}static containsPoint(t,e,i,n){return this.getBarycoord(t,e,i,n,en)===null?!1:en.x>=0&&en.y>=0&&en.x+en.y<=1}static getInterpolation(t,e,i,n,r,a,o,l){return this.getBarycoord(t,e,i,n,en)===null?(l.x=0,l.y=0,"z"in l&&(l.z=0),"w"in l&&(l.w=0),null):(l.setScalar(0),l.addScaledVector(r,en.x),l.addScaledVector(a,en.y),l.addScaledVector(o,en.z),l)}static getInterpolatedAttribute(t,e,i,n,r,a){return dl.setScalar(0),pl.setScalar(0),ml.setScalar(0),dl.fromBufferAttribute(t,e),pl.fromBufferAttribute(t,i),ml.fromBufferAttribute(t,n),a.setScalar(0),a.addScaledVector(dl,r.x),a.addScaledVector(pl,r.y),a.addScaledVector(ml,r.z),a}static isFrontFacing(t,e,i,n){return Ci.subVectors(i,e),tn.subVectors(t,e),Ci.cross(tn).dot(n)<0}set(t,e,i){return this.a.copy(t),this.b.copy(e),this.c.copy(i),this}setFromPointsAndIndices(t,e,i,n){return this.a.copy(t[e]),this.b.copy(t[i]),this.c.copy(t[n]),this}setFromAttributeAndIndices(t,e,i,n){return this.a.fromBufferAttribute(t,e),this.b.fromBufferAttribute(t,i),this.c.fromBufferAttribute(t,n),this}clone(){return new this.constructor().copy(this)}copy(t){return this.a.copy(t.a),this.b.copy(t.b),this.c.copy(t.c),this}getArea(){return Ci.subVectors(this.c,this.b),tn.subVectors(this.a,this.b),Ci.cross(tn).length()*.5}getMidpoint(t){return t.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(t){return s.getNormal(this.a,this.b,this.c,t)}getPlane(t){return t.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(t,e){return s.getBarycoord(t,this.a,this.b,this.c,e)}getInterpolation(t,e,i,n,r){return s.getInterpolation(t,this.a,this.b,this.c,e,i,n,r)}containsPoint(t){return s.containsPoint(t,this.a,this.b,this.c)}isFrontFacing(t){return s.isFrontFacing(this.a,this.b,this.c,t)}intersectsBox(t){return t.intersectsTriangle(this)}closestPointToPoint(t,e){let i=this.a,n=this.b,r=this.c,a,o;rs.subVectors(n,i),as.subVectors(r,i),hl.subVectors(t,i);let l=rs.dot(hl),c=as.dot(hl);if(l<=0&&c<=0)return e.copy(i);ul.subVectors(t,n);let h=rs.dot(ul),u=as.dot(ul);if(h>=0&&u<=h)return e.copy(n);let f=l*u-h*c;if(f<=0&&l>=0&&h<=0&&l-h>0)return a=l/(l-h),e.copy(i).addScaledVector(rs,a);fl.subVectors(t,r);let m=rs.dot(fl),g=as.dot(fl);if(g>=0&&m<=g)return e.copy(r);let x=m*c-l*g;if(x<=0&&c>=0&&g<=0)return o=c/(c-g),e.copy(i).addScaledVector(as,o);let d=h*g-m*u;if(d<=0&&u-h>=0&&m-g>=0)return hh.subVectors(r,n),o=(u-h)/(u-h+(m-g)),e.copy(n).addScaledVector(hh,o);let p=1/(d+x+f);return a=x*p,o=f*p,e.copy(i).addScaledVector(rs,a).addScaledVector(as,o)}equals(t){return t.a.equals(this.a)&&t.b.equals(this.b)&&t.c.equals(this.c)}},Xi=class{constructor(t=new z(1/0,1/0,1/0),e=new z(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=t,this.max=e}set(t,e){return this.min.copy(t),this.max.copy(e),this}setFromArray(t){this.makeEmpty();for(let e=0,i=t.length;e<i;e+=3)this.expandByPoint(Ii.fromArray(t,e));return this}setFromBufferAttribute(t){this.makeEmpty();for(let e=0,i=t.count;e<i;e++)this.expandByPoint(Ii.fromBufferAttribute(t,e));return this}setFromPoints(t){this.makeEmpty();for(let e=0,i=t.length;e<i;e++)this.expandByPoint(t[e]);return this}setFromCenterAndSize(t,e){let i=Ii.copy(e).multiplyScalar(.5);return this.min.copy(t).sub(i),this.max.copy(t).add(i),this}setFromObject(t,e=!1){return this.makeEmpty(),this.expandByObject(t,e)}clone(){return new this.constructor().copy(this)}copy(t){return this.min.copy(t.min),this.max.copy(t.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(t){return this.isEmpty()?t.set(0,0,0):t.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(t){return this.isEmpty()?t.set(0,0,0):t.subVectors(this.max,this.min)}expandByPoint(t){return this.min.min(t),this.max.max(t),this}expandByVector(t){return this.min.sub(t),this.max.add(t),this}expandByScalar(t){return this.min.addScalar(-t),this.max.addScalar(t),this}expandByObject(t,e=!1){t.updateWorldMatrix(!1,!1);let i=t.geometry;if(i!==void 0){let r=i.getAttribute("position");if(e===!0&&r!==void 0&&t.isInstancedMesh!==!0&&t.isBatchedMesh!==!0)for(let a=0,o=r.count;a<o;a++)t.isMesh===!0?t.getVertexPosition(a,Ii):Ii.fromBufferAttribute(r,a),Ii.applyMatrix4(t.matrixWorld),this.expandByPoint(Ii);else t.boundingBox!==void 0?(t.boundingBox===null&&t.computeBoundingBox(),Ir.copy(t.boundingBox)):(i.boundingBox===null&&i.computeBoundingBox(),Ir.copy(i.boundingBox)),Ir.applyMatrix4(t.matrixWorld),this.union(Ir)}let n=t.children;for(let r=0,a=n.length;r<a;r++)this.expandByObject(n[r],e);return this}containsPoint(t){return t.x>=this.min.x&&t.x<=this.max.x&&t.y>=this.min.y&&t.y<=this.max.y&&t.z>=this.min.z&&t.z<=this.max.z}containsBox(t){return this.min.x<=t.min.x&&t.max.x<=this.max.x&&this.min.y<=t.min.y&&t.max.y<=this.max.y&&this.min.z<=t.min.z&&t.max.z<=this.max.z}getParameter(t,e){return e.set((t.x-this.min.x)/(this.max.x-this.min.x),(t.y-this.min.y)/(this.max.y-this.min.y),(t.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(t){return t.max.x>=this.min.x&&t.min.x<=this.max.x&&t.max.y>=this.min.y&&t.min.y<=this.max.y&&t.max.z>=this.min.z&&t.min.z<=this.max.z}intersectsSphere(t){return t.isEmpty()?!1:(this.clampPoint(t.center,Ii),Ii.distanceToSquared(t.center)<=t.radius*t.radius)}intersectsPlane(t){let e,i;return t.normal.x>0?(e=t.normal.x*this.min.x,i=t.normal.x*this.max.x):(e=t.normal.x*this.max.x,i=t.normal.x*this.min.x),t.normal.y>0?(e+=t.normal.y*this.min.y,i+=t.normal.y*this.max.y):(e+=t.normal.y*this.max.y,i+=t.normal.y*this.min.y),t.normal.z>0?(e+=t.normal.z*this.min.z,i+=t.normal.z*this.max.z):(e+=t.normal.z*this.max.z,i+=t.normal.z*this.min.z),e<=-t.constant&&i>=-t.constant}intersectsTriangle(t){if(this.isEmpty()||(this.getCenter(Gs),Pr.subVectors(this.max,Gs),os.subVectors(t.a,Gs),ls.subVectors(t.b,Gs),cs.subVectors(t.c,Gs),!gl(fd,os,ls,cs,Pr)))return!1;xn.subVectors(ls,os),_n.subVectors(cs,ls),Dn.subVectors(os,cs);let e=[0,-xn.z,xn.y,0,-_n.z,_n.y,0,-Dn.z,Dn.y,xn.z,0,-xn.x,_n.z,0,-_n.x,Dn.z,0,-Dn.x,-xn.y,xn.x,0,-_n.y,_n.x,0,-Dn.y,Dn.x,0];return gl(e,os,ls,cs,Pr)?(Lr.crossVectors(xn,_n),e=[Lr.x,Lr.y,Lr.z],gl(e,os,ls,cs,Pr)):!1}clampPoint(t,e){return e.copy(t).clamp(this.min,this.max)}distanceToPoint(t){return this.clampPoint(t,Ii).distanceTo(t)}getBoundingSphere(t){return this.isEmpty()?t.makeEmpty():(this.getCenter(t.center),t.radius=this.getSize(Ii).length()*.5),t}intersect(t){return this.min.max(t.min),this.max.min(t.max),this.isEmpty()&&this.makeEmpty(),this}union(t){return this.min.min(t.min),this.max.max(t.max),this}applyMatrix4(t){return this.isEmpty()?this:(nn[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(t),nn[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(t),nn[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(t),nn[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(t),nn[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(t),nn[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(t),nn[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(t),nn[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(t),this.setFromPoints(nn),this)}translate(t){return this.min.add(t),this.max.add(t),this}equals(t){return t.min.equals(this.min)&&t.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(t){return this.min.fromArray(t.min),this.max.fromArray(t.max),this}},nn=[new z,new z,new z,new z,new z,new z,new z,new z],Ii=new z,Ir=new Xi,os=new z,ls=new z,cs=new z,xn=new z,_n=new z,Dn=new z,Gs=new z,Pr=new z,Lr=new z,Un=new z,fd=[1,0,0,0,1,0,0,0,1];function gl(s,t,e,i,n){for(let r=0,a=s.length-3;r<=a;r+=3){Un.fromArray(s,r);let o=n.x*Math.abs(Un.x)+n.y*Math.abs(Un.y)+n.z*Math.abs(Un.z),l=t.dot(Un),c=e.dot(Un),h=i.dot(Un);if(Math.max(-Math.max(l,c,h),Math.min(l,c,h))>o)return!1}return!0}var ze=new z,Nr=new le,dd=0,ue=class extends Wi{constructor(t,e,i=!1){if(super(),Array.isArray(t))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:dd++}),this.name="",this.array=t,this.itemSize=e,this.count=t!==void 0?t.length/e:0,this.normalized=i,this.usage=tc,this.updateRanges=[],this.gpuType=Si,this.version=0,this._normalizationScale=t!==void 0?_o(t):void 0}onUploadCallback(){}set needsUpdate(t){t===!0&&this.version++}setUsage(t){return this.usage=t,this}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}copy(t){return this.name=t.name,this.array=new t.array.constructor(t.array),this.itemSize=t.itemSize,this.count=t.count,this.normalized=t.normalized,this.usage=t.usage,this.gpuType=t.gpuType,this._normalizationScale=t._normalizationScale,this}copyAt(t,e,i){t*=this.itemSize,i*=e.itemSize;for(let n=0,r=this.itemSize;n<r;n++)this.array[t+n]=e.array[i+n];return this}copyArray(t){return this.array.set(t),this}applyMatrix3(t){if(this.itemSize===2)for(let e=0,i=this.count;e<i;e++)Nr.fromBufferAttribute(this,e),Nr.applyMatrix3(t),this.setXY(e,Nr.x,Nr.y);else if(this.itemSize===3)for(let e=0,i=this.count;e<i;e++)ze.fromBufferAttribute(this,e),ze.applyMatrix3(t),this.setXYZ(e,ze.x,ze.y,ze.z);return this}applyMatrix4(t){for(let e=0,i=this.count;e<i;e++)ze.fromBufferAttribute(this,e),ze.applyMatrix4(t),this.setXYZ(e,ze.x,ze.y,ze.z);return this}applyNormalMatrix(t){for(let e=0,i=this.count;e<i;e++)ze.fromBufferAttribute(this,e),ze.applyNormalMatrix(t),this.setXYZ(e,ze.x,ze.y,ze.z);return this}transformDirection(t){for(let e=0,i=this.count;e<i;e++)ze.fromBufferAttribute(this,e),ze.transformDirection(t),this.setXYZ(e,ze.x,ze.y,ze.z);return this}set(t,e=0){return this.array.set(t,e),this}getComponent(t,e){let i=this.array[t*this.itemSize+e];return this.normalized&&(i=this._denormalize(i)),i}setComponent(t,e,i){return this.normalized&&(i=this._normalize(i)),this.array[t*this.itemSize+e]=i,this}getX(t){let e=this.array[t*this.itemSize];return this.normalized&&(e=this._denormalize(e)),e}setX(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize]=e,this}getY(t){let e=this.array[t*this.itemSize+1];return this.normalized&&(e=this._denormalize(e)),e}setY(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+1]=e,this}getZ(t){let e=this.array[t*this.itemSize+2];return this.normalized&&(e=this._denormalize(e)),e}setZ(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+2]=e,this}getW(t){let e=this.array[t*this.itemSize+3];return this.normalized&&(e=this._denormalize(e)),e}setW(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+3]=e,this}setXY(t,e,i){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),i=this._normalize(i)),this.array[t+0]=e,this.array[t+1]=i,this}setXYZ(t,e,i,n){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),i=this._normalize(i),n=this._normalize(n)),this.array[t+0]=e,this.array[t+1]=i,this.array[t+2]=n,this}setXYZW(t,e,i,n,r){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),i=this._normalize(i),n=this._normalize(n),r=this._normalize(r)),this.array[t+0]=e,this.array[t+1]=i,this.array[t+2]=n,this.array[t+3]=r,this}onUpload(t){return this.onUploadCallback=t,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let t={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return t.name=this.name,t.usage=this.usage,t.gpuType=this.gpuType,t}dispose(){this.dispatchEvent({type:"dispose"})}_denormalize(t){let e=this._normalizationScale;return e!==void 0?Math.max(t/e,-1):au(t,this.array)}_normalize(t){let e=this._normalizationScale;return e!==void 0?Math.round(t*e):ou(t,this.array)}};var js=class extends ue{constructor(t,e,i){super(new Uint16Array(t),e,i)}};var Qs=class extends ue{constructor(t,e,i){super(new Uint32Array(t),e,i)}};var yi=class extends ue{constructor(t,e,i){super(new Float32Array(t),e,i)}},pd=new Xi,Hs=new z,xl=new z,Ms=class{constructor(t=new z,e=-1){this.isSphere=!0,this.center=t,this.radius=e}set(t,e){return this.center.copy(t),this.radius=e,this}setFromPoints(t,e){let i=this.center;e!==void 0?i.copy(e):pd.setFromPoints(t).getCenter(i);let n=0;for(let r=0,a=t.length;r<a;r++)n=Math.max(n,i.distanceToSquared(t[r]));return this.radius=Math.sqrt(n),this}copy(t){return this.center.copy(t.center),this.radius=t.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(t){return this.radius>=0&&t.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(t){return t.distanceTo(this.center)-this.radius}intersectsSphere(t){if(this.isEmpty()||t.isEmpty())return!1;let e=this.radius+t.radius;return t.center.distanceToSquared(this.center)<=e*e}intersectsBox(t){return t.intersectsSphere(this)}intersectsPlane(t){return Math.abs(t.distanceToPoint(this.center))<=this.radius}clampPoint(t,e){let i=this.center.distanceToSquared(t);return e.copy(t),i>this.radius*this.radius&&(e.sub(this.center).normalize(),e.multiplyScalar(this.radius).add(this.center)),e}getBoundingBox(t){return this.isEmpty()?(t.makeEmpty(),t):(t.set(this.center,this.center),t.expandByScalar(this.radius),t)}applyMatrix4(t){return this.center.applyMatrix4(t),this.radius=this.radius*t.getMaxScaleOnAxis(),this}translate(t){return this.center.add(t),this}expandByPoint(t){if(this.isEmpty())return this.center.copy(t),this.radius=0,this;Hs.subVectors(t,this.center);let e=Hs.lengthSq();if(e>this.radius*this.radius){let i=Math.sqrt(e),n=(i-this.radius)*.5;this.center.addScaledVector(Hs,n/i),this.radius+=n}return this}union(t){return t.isEmpty()?this:this.isEmpty()?(this.copy(t),this):(this.center.equals(t.center)===!0?this.radius=Math.max(this.radius,t.radius):(xl.subVectors(t.center,this.center).setLength(t.radius),this.expandByPoint(Hs.copy(t.center).add(xl)),this.expandByPoint(Hs.copy(t.center).sub(xl))),this)}equals(t){return t.center.equals(this.center)&&t.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(t){return this.radius=t.radius,this.center.fromArray(t.center),this}},md=0,_i=new ve,_l=new an,hs=new z,ui=new Xi,Vs=new Xi,ki=new z,Dr=new z,Ur=new z,Le=class s extends Wi{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:md++}),this.uuid=Yn(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(t){return Array.isArray(t)?this.index=new(jf(t)?Qs:js)(t,1):this.index=t,this}setIndirect(t,e=0){return this.indirect=t,this.indirectOffset=e,this}getIndirect(){return this.indirect}getAttribute(t){return this.attributes[t]}setAttribute(t,e){return this.attributes[t]=e,this}deleteAttribute(t){return delete this.attributes[t],this}hasAttribute(t){return this.attributes[t]!==void 0}addGroup(t,e,i=0){this.groups.push({start:t,count:e,materialIndex:i})}clearGroups(){this.groups=[]}setDrawRange(t,e){this.drawRange.start=t,this.drawRange.count=e}applyMatrix4(t){let e=this.attributes.position;e!==void 0&&(e.applyMatrix4(t),e.needsUpdate=!0);let i=this.attributes.normal;if(i!==void 0){let r=new Yt().getNormalMatrix(t);i.applyNormalMatrix(r),i.needsUpdate=!0}let n=this.attributes.tangent;return n!==void 0&&(n.transformDirection(t),n.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this._transformed=!0,this}applyQuaternion(t){return _i.makeRotationFromQuaternion(t),this.applyMatrix4(_i),this}rotateX(t){return _i.makeRotationX(t),this.applyMatrix4(_i),this}rotateY(t){return _i.makeRotationY(t),this.applyMatrix4(_i),this}rotateZ(t){return _i.makeRotationZ(t),this.applyMatrix4(_i),this}translate(t,e,i){return _i.makeTranslation(t,e,i),this.applyMatrix4(_i),this}scale(t,e,i){return _i.makeScale(t,e,i),this.applyMatrix4(_i),this}lookAt(t){return _l.lookAt(t),_l.updateMatrix(),this.applyMatrix4(_l.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(hs).negate(),this.translate(hs.x,hs.y,hs.z),this}setFromPoints(t){let e=this.getAttribute("position");if(e===void 0){let i=[];for(let n=0,r=t.length;n<r;n++){let a=t[n];i.push(a.x,a.y,a.z||0)}this.setAttribute("position",new yi(i,3))}else{let i=Math.min(t.length,e.count);for(let n=0;n<i;n++){let r=t[n];e.setXYZ(n,r.x,r.y,r.z||0)}t.length>e.count&&Xt("BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),e.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new Xi);let t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){Wt("BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new z(-1/0,-1/0,-1/0),new z(1/0,1/0,1/0));return}if(t!==void 0){if(this.boundingBox.setFromBufferAttribute(t),e)for(let i=0,n=e.length;i<n;i++){let r=e[i];ui.setFromBufferAttribute(r),this.morphTargetsRelative?(Dr.addVectors(this.boundingBox.min,ui.min),Ur.addVectors(this.boundingBox.max,ui.max),this.boundingBox.expandByPoint(Dr),this.boundingBox.expandByPoint(Ur)):(this.boundingBox.expandByPoint(ui.min),this.boundingBox.expandByPoint(ui.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&Wt('BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new Ms);let t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){Wt("BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new z,1/0);return}if(t){let i=this.boundingSphere.center;if(ui.setFromBufferAttribute(t),e)for(let r=0,a=e.length;r<a;r++){let o=e[r];Vs.setFromBufferAttribute(o),this.morphTargetsRelative?(Dr.addVectors(ui.min,Vs.min),Ur.addVectors(ui.max,Vs.max),ui.expandByPoint(Dr),ui.expandByPoint(Ur)):(ui.expandByPoint(Vs.min),ui.expandByPoint(Vs.max))}ui.getCenter(i);let n=0;for(let r=0,a=t.count;r<a;r++)ki.fromBufferAttribute(t,r),n=Math.max(n,i.distanceToSquared(ki));if(e)for(let r=0,a=e.length;r<a;r++){let o=e[r],l=this.morphTargetsRelative;for(let c=0,h=o.count;c<h;c++)ki.fromBufferAttribute(o,c),l&&(hs.fromBufferAttribute(t,c),ki.add(hs)),n=Math.max(n,i.distanceToSquared(ki))}this.boundingSphere.radius=Math.sqrt(n),isNaN(this.boundingSphere.radius)&&Wt('BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let t=this.index,e=this.attributes;if(t===null||e.position===void 0||e.normal===void 0||e.uv===void 0){Wt("BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let i=e.position,n=e.normal,r=e.uv,a=this.getAttribute("tangent");(a===void 0||a.count!==i.count)&&(a=new ue(new Float32Array(4*i.count),4),this.setAttribute("tangent",a));let o=[],l=[],c=new Uint8Array(i.count);for(let R=0;R<i.count;R++)o[R]=new z,l[R]=new z;let h=new z,u=new z,f=new z,m=new le,g=new le,x=new le,d=new z,p=new z;function y(R,T,P){c[R]=c[T]=c[P]=1,h.fromBufferAttribute(i,R),u.fromBufferAttribute(i,T),f.fromBufferAttribute(i,P),m.fromBufferAttribute(r,R),g.fromBufferAttribute(r,T),x.fromBufferAttribute(r,P),u.sub(h),f.sub(h),g.sub(m),x.sub(m);let D=1/(g.x*x.y-x.x*g.y);isFinite(D)&&(d.copy(u).multiplyScalar(x.y).addScaledVector(f,-g.y).multiplyScalar(D),p.copy(f).multiplyScalar(g.x).addScaledVector(u,-x.x).multiplyScalar(D),o[R].add(d),o[T].add(d),o[P].add(d),l[R].add(p),l[T].add(p),l[P].add(p))}let v=this.groups;v.length===0&&(v=[{start:0,count:t.count}]);for(let R=0,T=v.length;R<T;++R){let P=v[R],D=P.start,L=P.count;for(let U=D,O=Math.min(t.count,D+L);U<O;U+=3)y(t.getX(U+0),t.getX(U+1),t.getX(U+2))}let S=new z,A=new z,b=new z,_=new z;function M(R){b.fromBufferAttribute(n,R),_.copy(b);let T=o[R];S.copy(T),S.sub(b.multiplyScalar(b.dot(T))).normalize(),S.lengthSq()===0&&(Math.abs(_.x)<.9?S.set(1,0,0):S.set(0,1,0),S.crossVectors(_,S).normalize()),A.crossVectors(_,T);let D=A.dot(l[R])<0?-1:1;a.setXYZW(R,S.x,S.y,S.z,D)}for(let R=0,T=i.count;R<T;++R)c[R]&&M(R);this._transformed=!0}computeVertexNormals(){let t=this.index,e=this.getAttribute("position");if(e!==void 0){let i=this.getAttribute("normal");if(i===void 0||i.count!==e.count)i=new ue(new Float32Array(e.count*3),3),this.setAttribute("normal",i);else for(let f=0,m=i.count;f<m;f++)i.setXYZ(f,0,0,0);let n=new z,r=new z,a=new z,o=new z,l=new z,c=new z,h=new z,u=new z;if(t)for(let f=0,m=t.count;f<m;f+=3){let g=t.getX(f+0),x=t.getX(f+1),d=t.getX(f+2);n.fromBufferAttribute(e,g),r.fromBufferAttribute(e,x),a.fromBufferAttribute(e,d),h.subVectors(a,r),u.subVectors(n,r),h.cross(u),o.fromBufferAttribute(i,g),l.fromBufferAttribute(i,x),c.fromBufferAttribute(i,d),o.add(h),l.add(h),c.add(h),i.setXYZ(g,o.x,o.y,o.z),i.setXYZ(x,l.x,l.y,l.z),i.setXYZ(d,c.x,c.y,c.z)}else for(let f=0,m=e.count;f<m;f+=3)n.fromBufferAttribute(e,f+0),r.fromBufferAttribute(e,f+1),a.fromBufferAttribute(e,f+2),h.subVectors(a,r),u.subVectors(n,r),h.cross(u),i.setXYZ(f+0,h.x,h.y,h.z),i.setXYZ(f+1,h.x,h.y,h.z),i.setXYZ(f+2,h.x,h.y,h.z);this.normalizeNormals(),i.needsUpdate=!0}}normalizeNormals(){let t=this.attributes.normal;for(let e=0,i=t.count;e<i;e++)ki.fromBufferAttribute(t,e),ki.normalize(),t.setXYZ(e,ki.x,ki.y,ki.z)}toNonIndexed(){function t(o,l){let c=o.array,h=o.itemSize,u=o.normalized,f=new c.constructor(l.length*h),m=0,g=0;for(let x=0,d=l.length;x<d;x++){o.isInterleavedBufferAttribute?m=l[x]*o.data.stride+o.offset:m=l[x]*h;for(let p=0;p<h;p++)f[g++]=c[m++]}return new ue(f,h,u)}if(this.index===null)return Xt("BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let e=new s,i=this.index.array,n=this.attributes;for(let o in n){let l=n[o],c=t(l,i);e.setAttribute(o,c)}let r=this.morphAttributes;for(let o in r){let l=[],c=r[o];for(let h=0,u=c.length;h<u;h++){let f=c[h],m=t(f,i);l.push(m)}e.morphAttributes[o]=l}e.morphTargetsRelative=this.morphTargetsRelative;let a=this.groups;for(let o=0,l=a.length;o<l;o++){let c=a[o];e.addGroup(c.start,c.count,c.materialIndex)}return e}toJSON(){let t={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(t.uuid=this.uuid,t.type=this.parameters!==void 0&&this._transformed===!0?"BufferGeometry":this.type,t.name=this.name,Object.keys(this.userData).length>0&&(t.userData=this.userData),this.parameters!==void 0&&this._transformed!==!0){let l=this.parameters;for(let c in l)l[c]!==void 0&&(t[c]=l[c]);return t}t.data={attributes:{}};let e=this.index;e!==null&&(t.data.index={type:e.array.constructor.name,array:Array.prototype.slice.call(e.array)});let i=this.attributes;for(let l in i){let c=i[l];t.data.attributes[l]=c.toJSON(t.data)}let n={},r=!1;for(let l in this.morphAttributes){let c=this.morphAttributes[l],h=[];for(let u=0,f=c.length;u<f;u++){let m=c[u];h.push(m.toJSON(t.data))}h.length>0&&(n[l]=h,r=!0)}r&&(t.data.morphAttributes=n,t.data.morphTargetsRelative=this.morphTargetsRelative);let a=this.groups;a.length>0&&(t.data.groups=JSON.parse(JSON.stringify(a)));let o=this.boundingSphere;return o!==null&&(t.data.boundingSphere=o.toJSON()),t}clone(){return new this.constructor().copy(this)}copy(t){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let e={};this.name=t.name;let i=t.index;i!==null&&this.setIndex(i.clone());let n=t.attributes;for(let c in n){let h=n[c];this.setAttribute(c,h.clone(e))}let r=t.morphAttributes;for(let c in r){let h=[],u=r[c];for(let f=0,m=u.length;f<m;f++)h.push(u[f].clone(e));this.morphAttributes[c]=h}this.morphTargetsRelative=t.morphTargetsRelative;let a=t.groups;for(let c=0,h=a.length;c<h;c++){let u=a[c];this.addGroup(u.start,u.count,u.materialIndex)}let o=t.boundingBox;o!==null&&(this.boundingBox=o.clone());let l=t.boundingSphere;return l!==null&&(this.boundingSphere=l.clone()),this.drawRange.start=t.drawRange.start,this.drawRange.count=t.drawRange.count,this.userData=t.userData,this._transformed=t._transformed,this}dispose(){this.dispatchEvent({type:"dispose"})}},pa=class{constructor(t,e){this.isInterleavedBuffer=!0,this.array=t,this.stride=e,this.count=t!==void 0?t.length/e:0,this.usage=tc,this.updateRanges=[],this.version=0,this.uuid=Yn()}onUploadCallback(){}set needsUpdate(t){t===!0&&this.version++}setUsage(t){return this.usage=t,this}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}copy(t){return this.array=new t.array.constructor(t.array),this.count=t.count,this.stride=t.stride,this.usage=t.usage,this}copyAt(t,e,i){t*=this.stride,i*=e.stride;for(let n=0,r=this.stride;n<r;n++)this.array[t+n]=e.array[i+n];return this}set(t,e=0){return this.array.set(t,e),this}clone(t){t.arrayBuffers===void 0&&(t.arrayBuffers={});let e=uh(this.array);t.arrayBuffers[e]===void 0&&(t.arrayBuffers[e]=this.array.slice(0).buffer);let i=new this.array.constructor(t.arrayBuffers[e]),n=new this.constructor(i,this.stride);return n.setUsage(this.usage),n}onUpload(t){return this.onUploadCallback=t,this}toJSON(t){t.arrayBuffers===void 0&&(t.arrayBuffers={});let e=uh(this.array);t.arrayBuffers[e]===void 0&&(t.arrayBuffers[e]=Array.from(new Uint32Array(this.array.slice(0).buffer)));let i={uuid:this.uuid,buffer:e,type:this.array.constructor.name,stride:this.stride};return i.usage=this.usage,i}};function uh(s){return s.buffer._uuid===void 0&&(s.buffer._uuid=Yn()),s.byteOffset===0&&s.byteLength===s.buffer.byteLength?s.buffer._uuid:s.buffer._uuid+":"+s.byteOffset+":"+s.byteLength}var ii=new z,on=class s{constructor(t,e,i,n=!1){this.isInterleavedBufferAttribute=!0,this.name="",this.data=t,this.itemSize=e,this.offset=i,this.normalized=n,this._normalizationScale=t!==void 0?_o(t.array):void 0}get count(){return this.data.count}get array(){return this.data.array}set needsUpdate(t){this.data.needsUpdate=t}applyMatrix4(t){for(let e=0,i=this.data.count;e<i;e++)ii.fromBufferAttribute(this,e),ii.applyMatrix4(t),this.setXYZ(e,ii.x,ii.y,ii.z);return this}applyNormalMatrix(t){for(let e=0,i=this.count;e<i;e++)ii.fromBufferAttribute(this,e),ii.applyNormalMatrix(t),this.setXYZ(e,ii.x,ii.y,ii.z);return this}transformDirection(t){for(let e=0,i=this.count;e<i;e++)ii.fromBufferAttribute(this,e),ii.transformDirection(t),this.setXYZ(e,ii.x,ii.y,ii.z);return this}getComponent(t,e){let i=this.array[t*this.data.stride+this.offset+e];return this.normalized&&(i=this._denormalize(i)),i}setComponent(t,e,i){return this.normalized&&(i=this._normalize(i)),this.data.array[t*this.data.stride+this.offset+e]=i,this}setX(t,e){return this.normalized&&(e=this._normalize(e)),this.data.array[t*this.data.stride+this.offset]=e,this}setY(t,e){return this.normalized&&(e=this._normalize(e)),this.data.array[t*this.data.stride+this.offset+1]=e,this}setZ(t,e){return this.normalized&&(e=this._normalize(e)),this.data.array[t*this.data.stride+this.offset+2]=e,this}setW(t,e){return this.normalized&&(e=this._normalize(e)),this.data.array[t*this.data.stride+this.offset+3]=e,this}getX(t){let e=this.data.array[t*this.data.stride+this.offset];return this.normalized&&(e=this._denormalize(e)),e}getY(t){let e=this.data.array[t*this.data.stride+this.offset+1];return this.normalized&&(e=this._denormalize(e)),e}getZ(t){let e=this.data.array[t*this.data.stride+this.offset+2];return this.normalized&&(e=this._denormalize(e)),e}getW(t){let e=this.data.array[t*this.data.stride+this.offset+3];return this.normalized&&(e=this._denormalize(e)),e}setXY(t,e,i){return t=t*this.data.stride+this.offset,this.normalized&&(e=this._normalize(e),i=this._normalize(i)),this.data.array[t+0]=e,this.data.array[t+1]=i,this}setXYZ(t,e,i,n){return t=t*this.data.stride+this.offset,this.normalized&&(e=this._normalize(e),i=this._normalize(i),n=this._normalize(n)),this.data.array[t+0]=e,this.data.array[t+1]=i,this.data.array[t+2]=n,this}setXYZW(t,e,i,n,r){return t=t*this.data.stride+this.offset,this.normalized&&(e=this._normalize(e),i=this._normalize(i),n=this._normalize(n),r=this._normalize(r)),this.data.array[t+0]=e,this.data.array[t+1]=i,this.data.array[t+2]=n,this.data.array[t+3]=r,this}clone(t){if(t===void 0){Zs("InterleavedBufferAttribute.clone(): Cloning an interleaved buffer attribute will de-interleave buffer data.");let e=[];for(let i=0;i<this.count;i++){let n=i*this.data.stride+this.offset;for(let r=0;r<this.itemSize;r++)e.push(this.data.array[n+r])}return new ue(new this.array.constructor(e),this.itemSize,this.normalized)}else return t.interleavedBuffers===void 0&&(t.interleavedBuffers={}),t.interleavedBuffers[this.data.uuid]===void 0&&(t.interleavedBuffers[this.data.uuid]=this.data.clone(t)),new s(t.interleavedBuffers[this.data.uuid],this.itemSize,this.offset,this.normalized)}toJSON(t){if(t===void 0){Zs("InterleavedBufferAttribute.toJSON(): Serializing an interleaved buffer attribute will de-interleave buffer data.");let e=[];for(let i=0;i<this.count;i++){let n=i*this.data.stride+this.offset;for(let r=0;r<this.itemSize;r++)e.push(this.data.array[n+r])}return{itemSize:this.itemSize,type:this.array.constructor.name,array:e,normalized:this.normalized}}else return t.interleavedBuffers===void 0&&(t.interleavedBuffers={}),t.interleavedBuffers[this.data.uuid]===void 0&&(t.interleavedBuffers[this.data.uuid]=this.data.toJSON(t)),{isInterleavedBufferAttribute:!0,itemSize:this.itemSize,data:this.data.uuid,offset:this.offset,normalized:this.normalized}}_denormalize(t){let e=this._normalizationScale;return e!==void 0?Math.max(t/e,-1):au(t,this.data.array)}_normalize(t){let e=this._normalizationScale;return e!==void 0?Math.round(t*e):ou(t,this.data.array)}},vl=new z,gd=new z,xd=new Yt,Pi=class{constructor(t=new z(1,0,0),e=0){this.isPlane=!0,this.normal=t,this.constant=e}set(t,e){return this.normal.copy(t),this.constant=e,this}setComponents(t,e,i,n){return this.normal.set(t,e,i),this.constant=n,this}setFromNormalAndCoplanarPoint(t,e){return this.normal.copy(t),this.constant=-e.dot(this.normal),this}setFromCoplanarPoints(t,e,i){let n=vl.subVectors(i,e).cross(gd.subVectors(t,e)).normalize();return this.setFromNormalAndCoplanarPoint(n,t),this}copy(t){return this.normal.copy(t.normal),this.constant=t.constant,this}normalize(){let t=1/this.normal.length();return this.normal.multiplyScalar(t),this.constant*=t,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(t){return this.normal.dot(t)+this.constant}distanceToSphere(t){return this.distanceToPoint(t.center)-t.radius}projectPoint(t,e){return e.copy(t).addScaledVector(this.normal,-this.distanceToPoint(t))}intersectLine(t,e,i=!0){let n=t.delta(vl),r=this.normal.dot(n);if(r===0)return this.distanceToPoint(t.start)===0?e.copy(t.start):null;let a=-(t.start.dot(this.normal)+this.constant)/r;return i===!0&&(a<0||a>1)?null:e.copy(t.start).addScaledVector(n,a)}intersectsLine(t){let e=this.distanceToPoint(t.start),i=this.distanceToPoint(t.end);return e<0&&i>0||i<0&&e>0}intersectsBox(t){return t.intersectsPlane(this)}intersectsSphere(t){return t.intersectsPlane(this)}coplanarPoint(t){return t.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(t,e){let i=e||xd.getNormalMatrix(t),n=this.coplanarPoint(vl).applyMatrix4(t),r=this.normal.applyMatrix3(i).normalize();return this.constant=-n.dot(r),this}translate(t){return this.constant-=t.dot(this.normal),this}equals(t){return t.normal.equals(this.normal)&&t.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(t){return this.normal.fromArray(t.normal),this.constant=t.constant,this}},_d=0,kn=class extends Wi{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:_d++}),this.uuid=Yn(),this.name="",this.type="Material",this.blending=Es,this.side=Ni,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=Pl,this.blendDst=Ll,this.blendEquation=Vn,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new me(0,0,0),this.blendAlpha=0,this.depthFunc=ms,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=Jh,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=ta,this.stencilZFail=ta,this.stencilZPass=ta,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(t){this._alphaTest>0!=t>0&&this.version++,this._alphaTest=t}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(t){if(t!==void 0)for(let e in t){let i=t[e];if(i===void 0){Xt(`Material: parameter '${e}' has value of undefined.`);continue}let n=this[e];if(n===void 0){Xt(`Material: '${e}' is not a property of THREE.${this.type}.`);continue}n&&n.isColor?n.set(i):n&&n.isVector2&&i&&i.isVector2||n&&n.isEuler&&i&&i.isEuler||n&&n.isVector3&&i&&i.isVector3?n.copy(i):this[e]=i}}toJSON(t){let e=t===void 0||typeof t=="string";e&&(t={textures:{},images:{}});let i={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};i.uuid=this.uuid,i.type=this.type,i.blending=this.blending,i.side=this.side,i.shadowSide=this.shadowSide,i.vertexColors=this.vertexColors,i.opacity=this.opacity,i.transparent=this.transparent,i.blendSrc=this.blendSrc,i.blendDst=this.blendDst,i.blendEquation=this.blendEquation,i.blendSrcAlpha=this.blendSrcAlpha,i.blendDstAlpha=this.blendDstAlpha,i.blendEquationAlpha=this.blendEquationAlpha,i.blendColor=this.blendColor.getHex(),i.blendAlpha=this.blendAlpha,i.depthFunc=this.depthFunc,i.depthTest=this.depthTest,i.depthWrite=this.depthWrite,i.colorWrite=this.colorWrite,i.clipIntersection=this.clipIntersection,i.clipShadows=this.clipShadows,i.stencilWriteMask=this.stencilWriteMask,i.stencilFunc=this.stencilFunc,i.stencilRef=this.stencilRef,i.stencilFuncMask=this.stencilFuncMask,i.stencilFail=this.stencilFail,i.stencilZFail=this.stencilZFail,i.stencilZPass=this.stencilZPass,i.stencilWrite=this.stencilWrite,i.polygonOffset=this.polygonOffset,i.polygonOffsetFactor=this.polygonOffsetFactor,i.polygonOffsetUnits=this.polygonOffsetUnits,i.dithering=this.dithering,i.alphaTest=this.alphaTest,i.alphaHash=this.alphaHash,i.alphaToCoverage=this.alphaToCoverage,i.premultipliedAlpha=this.premultipliedAlpha,i.forceSinglePass=this.forceSinglePass,i.allowOverride=this.allowOverride,i.visible=this.visible,i.toneMapped=this.toneMapped,i.name=this.name,this.color&&this.color.isColor&&(i.color=this.color.getHex()),this.roughness!==void 0&&(i.roughness=this.roughness),this.metalness!==void 0&&(i.metalness=this.metalness),this.sheen!==void 0&&(i.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(i.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(i.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(i.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&(i.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(i.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(i.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(i.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(i.shininess=this.shininess),this.clearcoat!==void 0&&(i.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(i.clearcoatRoughness=this.clearcoatRoughness),this.diffuseRoughness!==void 0&&(i.diffuseRoughness=this.diffuseRoughness),this.diffuseRoughnessMap&&this.diffuseRoughnessMap.isTexture&&(i.diffuseRoughnessMap=this.diffuseRoughnessMap.toJSON(t).uuid),this.clearcoatMap&&this.clearcoatMap.isTexture&&(i.clearcoatMap=this.clearcoatMap.toJSON(t).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(i.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(t).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(i.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(t).uuid,i.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(i.sheenColorMap=this.sheenColorMap.toJSON(t).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(i.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(t).uuid),this.dispersion!==void 0&&(i.dispersion=this.dispersion),this.retroreflectivity!==void 0&&(i.retroreflectivity=this.retroreflectivity),this.iridescence!==void 0&&(i.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(i.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessMinimum!==void 0&&(i.iridescenceThicknessMinimum=this.iridescenceThicknessMinimum),this.iridescenceThicknessMaximum!==void 0&&(i.iridescenceThicknessMaximum=this.iridescenceThicknessMaximum),this.iridescenceMap&&this.iridescenceMap.isTexture&&(i.iridescenceMap=this.iridescenceMap.toJSON(t).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(i.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(t).uuid),this.anisotropy!==void 0&&(i.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(i.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(i.anisotropyMap=this.anisotropyMap.toJSON(t).uuid),this.map&&this.map.isTexture&&(i.map=this.map.toJSON(t).uuid),this.matcap&&this.matcap.isTexture&&(i.matcap=this.matcap.toJSON(t).uuid),this.alphaMap&&this.alphaMap.isTexture&&(i.alphaMap=this.alphaMap.toJSON(t).uuid),this.lightMap&&this.lightMap.isTexture&&(i.lightMap=this.lightMap.toJSON(t).uuid,i.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(i.aoMap=this.aoMap.toJSON(t).uuid,i.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(i.bumpMap=this.bumpMap.toJSON(t).uuid,i.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(i.normalMap=this.normalMap.toJSON(t).uuid,i.normalMapType=this.normalMapType,i.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(i.displacementMap=this.displacementMap.toJSON(t).uuid,i.displacementScale=this.displacementScale,i.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(i.roughnessMap=this.roughnessMap.toJSON(t).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(i.metalnessMap=this.metalnessMap.toJSON(t).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(i.emissiveMap=this.emissiveMap.toJSON(t).uuid),this.specularMap&&this.specularMap.isTexture&&(i.specularMap=this.specularMap.toJSON(t).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(i.specularIntensityMap=this.specularIntensityMap.toJSON(t).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(i.specularColorMap=this.specularColorMap.toJSON(t).uuid),this.envMap&&this.envMap.isTexture&&(i.envMap=this.envMap.toJSON(t).uuid,this.combine!==void 0&&(i.combine=this.combine)),this.envMapRotation!==void 0&&(i.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(i.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(i.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(i.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(i.gradientMap=this.gradientMap.toJSON(t).uuid),this.transmission!==void 0&&(i.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(i.transmissionMap=this.transmissionMap.toJSON(t).uuid),this.thickness!==void 0&&(i.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(i.thicknessMap=this.thicknessMap.toJSON(t).uuid),this.attenuationDistance!==void 0&&(i.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(i.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(i.size=this.size),this.sizeAttenuation!==void 0&&(i.sizeAttenuation=this.sizeAttenuation),Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0&&(i.clippingPlanes=this.clippingPlanes.map(r=>r.toJSON())),this.rotation!==void 0&&(i.rotation=this.rotation),this.depthPacking!==void 0&&(i.depthPacking=this.depthPacking),this.linewidth!==void 0&&(i.linewidth=this.linewidth),this.linecap!==void 0&&(i.linecap=this.linecap),this.linejoin!==void 0&&(i.linejoin=this.linejoin),this.dashSize!==void 0&&(i.dashSize=this.dashSize),this.gapSize!==void 0&&(i.gapSize=this.gapSize),this.scale!==void 0&&(i.scale=this.scale),this.wireframe!==void 0&&(i.wireframe=this.wireframe),this.wireframeLinewidth!==void 0&&(i.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!==void 0&&(i.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!==void 0&&(i.wireframeLinejoin=this.wireframeLinejoin),this.flatShading!==void 0&&(i.flatShading=this.flatShading),this.fog!==void 0&&(i.fog=this.fog),Object.keys(this.userData).length>0&&(i.userData=this.userData);function n(r){let a=[];for(let o in r){let l=r[o];delete l.metadata,a.push(l)}return a}if(e){let r=n(t.textures),a=n(t.images);r.length>0&&(i.textures=r),a.length>0&&(i.images=a)}return i}fromJSON(t,e){if(t.uuid!==void 0&&(this.uuid=t.uuid),t.name!==void 0&&(this.name=t.name),t.color!==void 0&&this.color!==void 0&&this.color.setHex(t.color),t.roughness!==void 0&&(this.roughness=t.roughness),t.metalness!==void 0&&(this.metalness=t.metalness),t.sheen!==void 0&&(this.sheen=t.sheen),t.sheenColor!==void 0&&(this.sheenColor=new me().setHex(t.sheenColor)),t.sheenRoughness!==void 0&&(this.sheenRoughness=t.sheenRoughness),t.emissive!==void 0&&this.emissive!==void 0&&this.emissive.setHex(t.emissive),t.specular!==void 0&&this.specular!==void 0&&this.specular.setHex(t.specular),t.specularIntensity!==void 0&&(this.specularIntensity=t.specularIntensity),t.specularColor!==void 0&&this.specularColor!==void 0&&this.specularColor.setHex(t.specularColor),t.shininess!==void 0&&(this.shininess=t.shininess),t.clearcoat!==void 0&&(this.clearcoat=t.clearcoat),t.clearcoatRoughness!==void 0&&(this.clearcoatRoughness=t.clearcoatRoughness),t.diffuseRoughness!==void 0&&(this.diffuseRoughness=t.diffuseRoughness),t.dispersion!==void 0&&(this.dispersion=t.dispersion),t.retroreflectivity!==void 0&&(this.retroreflectivity=t.retroreflectivity),t.iridescence!==void 0&&(this.iridescence=t.iridescence),t.iridescenceIOR!==void 0&&(this.iridescenceIOR=t.iridescenceIOR),t.iridescenceThicknessMinimum!==void 0&&(this.iridescenceThicknessMinimum=t.iridescenceThicknessMinimum),t.iridescenceThicknessMaximum!==void 0&&(this.iridescenceThicknessMaximum=t.iridescenceThicknessMaximum),t.iridescenceThicknessRange!==void 0&&(this.iridescenceThicknessMinimum=t.iridescenceThicknessRange[0],this.iridescenceThicknessMaximum=t.iridescenceThicknessRange[1]),t.transmission!==void 0&&(this.transmission=t.transmission),t.thickness!==void 0&&(this.thickness=t.thickness),t.attenuationDistance!==void 0&&(this.attenuationDistance=t.attenuationDistance===null?1/0:t.attenuationDistance),t.attenuationColor!==void 0&&this.attenuationColor!==void 0&&this.attenuationColor.setHex(t.attenuationColor),t.anisotropy!==void 0&&(this.anisotropy=t.anisotropy),t.anisotropyRotation!==void 0&&(this.anisotropyRotation=t.anisotropyRotation),t.fog!==void 0&&(this.fog=t.fog),t.flatShading!==void 0&&(this.flatShading=t.flatShading),t.blending!==void 0&&(this.blending=t.blending),t.combine!==void 0&&(this.combine=t.combine),t.side!==void 0&&(this.side=t.side),t.shadowSide!==void 0&&(this.shadowSide=t.shadowSide),t.opacity!==void 0&&(this.opacity=t.opacity),t.transparent!==void 0&&(this.transparent=t.transparent),t.alphaTest!==void 0&&(this.alphaTest=t.alphaTest),t.alphaHash!==void 0&&(this.alphaHash=t.alphaHash),t.depthFunc!==void 0&&(this.depthFunc=t.depthFunc),t.depthTest!==void 0&&(this.depthTest=t.depthTest),t.depthWrite!==void 0&&(this.depthWrite=t.depthWrite),t.colorWrite!==void 0&&(this.colorWrite=t.colorWrite),t.clippingPlanes!==void 0&&(this.clippingPlanes=t.clippingPlanes.map(i=>new Pi().fromJSON(i))),t.clipIntersection!==void 0&&(this.clipIntersection=t.clipIntersection),t.clipShadows!==void 0&&(this.clipShadows=t.clipShadows),t.depthPacking!==void 0&&(this.depthPacking=t.depthPacking),t.blendSrc!==void 0&&(this.blendSrc=t.blendSrc),t.blendDst!==void 0&&(this.blendDst=t.blendDst),t.blendEquation!==void 0&&(this.blendEquation=t.blendEquation),t.blendSrcAlpha!==void 0&&(this.blendSrcAlpha=t.blendSrcAlpha),t.blendDstAlpha!==void 0&&(this.blendDstAlpha=t.blendDstAlpha),t.blendEquationAlpha!==void 0&&(this.blendEquationAlpha=t.blendEquationAlpha),t.blendColor!==void 0&&this.blendColor!==void 0&&this.blendColor.setHex(t.blendColor),t.blendAlpha!==void 0&&(this.blendAlpha=t.blendAlpha),t.stencilWriteMask!==void 0&&(this.stencilWriteMask=t.stencilWriteMask),t.stencilFunc!==void 0&&(this.stencilFunc=t.stencilFunc),t.stencilRef!==void 0&&(this.stencilRef=t.stencilRef),t.stencilFuncMask!==void 0&&(this.stencilFuncMask=t.stencilFuncMask),t.stencilFail!==void 0&&(this.stencilFail=t.stencilFail),t.stencilZFail!==void 0&&(this.stencilZFail=t.stencilZFail),t.stencilZPass!==void 0&&(this.stencilZPass=t.stencilZPass),t.stencilWrite!==void 0&&(this.stencilWrite=t.stencilWrite),t.wireframe!==void 0&&(this.wireframe=t.wireframe),t.wireframeLinewidth!==void 0&&(this.wireframeLinewidth=t.wireframeLinewidth),t.wireframeLinecap!==void 0&&(this.wireframeLinecap=t.wireframeLinecap),t.wireframeLinejoin!==void 0&&(this.wireframeLinejoin=t.wireframeLinejoin),t.rotation!==void 0&&(this.rotation=t.rotation),t.linewidth!==void 0&&(this.linewidth=t.linewidth),t.linecap!==void 0&&(this.linecap=t.linecap),t.linejoin!==void 0&&(this.linejoin=t.linejoin),t.dashSize!==void 0&&(this.dashSize=t.dashSize),t.gapSize!==void 0&&(this.gapSize=t.gapSize),t.scale!==void 0&&(this.scale=t.scale),t.polygonOffset!==void 0&&(this.polygonOffset=t.polygonOffset),t.polygonOffsetFactor!==void 0&&(this.polygonOffsetFactor=t.polygonOffsetFactor),t.polygonOffsetUnits!==void 0&&(this.polygonOffsetUnits=t.polygonOffsetUnits),t.dithering!==void 0&&(this.dithering=t.dithering),t.alphaToCoverage!==void 0&&(this.alphaToCoverage=t.alphaToCoverage),t.premultipliedAlpha!==void 0&&(this.premultipliedAlpha=t.premultipliedAlpha),t.forceSinglePass!==void 0&&(this.forceSinglePass=t.forceSinglePass),t.allowOverride!==void 0&&(this.allowOverride=t.allowOverride),t.visible!==void 0&&(this.visible=t.visible),t.toneMapped!==void 0&&(this.toneMapped=t.toneMapped),t.userData!==void 0&&(this.userData=t.userData),t.vertexColors!==void 0&&(typeof t.vertexColors=="number"?this.vertexColors=t.vertexColors>0:this.vertexColors=t.vertexColors),t.size!==void 0&&(this.size=t.size),t.sizeAttenuation!==void 0&&(this.sizeAttenuation=t.sizeAttenuation),t.map!==void 0&&(this.map=e[t.map]||null),t.matcap!==void 0&&(this.matcap=e[t.matcap]||null),t.alphaMap!==void 0&&(this.alphaMap=e[t.alphaMap]||null),t.bumpMap!==void 0&&(this.bumpMap=e[t.bumpMap]||null),t.bumpScale!==void 0&&(this.bumpScale=t.bumpScale),t.normalMap!==void 0&&(this.normalMap=e[t.normalMap]||null),t.normalMapType!==void 0&&(this.normalMapType=t.normalMapType),t.normalScale!==void 0){let i=t.normalScale;Array.isArray(i)===!1&&(i=[i,i]),this.normalScale=new le().fromArray(i)}return t.displacementMap!==void 0&&(this.displacementMap=e[t.displacementMap]||null),t.displacementScale!==void 0&&(this.displacementScale=t.displacementScale),t.displacementBias!==void 0&&(this.displacementBias=t.displacementBias),t.roughnessMap!==void 0&&(this.roughnessMap=e[t.roughnessMap]||null),t.metalnessMap!==void 0&&(this.metalnessMap=e[t.metalnessMap]||null),t.emissiveMap!==void 0&&(this.emissiveMap=e[t.emissiveMap]||null),t.emissiveIntensity!==void 0&&(this.emissiveIntensity=t.emissiveIntensity),t.specularMap!==void 0&&(this.specularMap=e[t.specularMap]||null),t.specularIntensityMap!==void 0&&(this.specularIntensityMap=e[t.specularIntensityMap]||null),t.specularColorMap!==void 0&&(this.specularColorMap=e[t.specularColorMap]||null),t.envMap!==void 0&&(this.envMap=e[t.envMap]||null),t.envMapRotation!==void 0&&this.envMapRotation.fromArray(t.envMapRotation),t.envMapIntensity!==void 0&&(this.envMapIntensity=t.envMapIntensity),t.reflectivity!==void 0&&(this.reflectivity=t.reflectivity),t.refractionRatio!==void 0&&(this.refractionRatio=t.refractionRatio),t.lightMap!==void 0&&(this.lightMap=e[t.lightMap]||null),t.lightMapIntensity!==void 0&&(this.lightMapIntensity=t.lightMapIntensity),t.aoMap!==void 0&&(this.aoMap=e[t.aoMap]||null),t.aoMapIntensity!==void 0&&(this.aoMapIntensity=t.aoMapIntensity),t.gradientMap!==void 0&&(this.gradientMap=e[t.gradientMap]||null),t.clearcoatMap!==void 0&&(this.clearcoatMap=e[t.clearcoatMap]||null),t.clearcoatRoughnessMap!==void 0&&(this.clearcoatRoughnessMap=e[t.clearcoatRoughnessMap]||null),t.clearcoatNormalMap!==void 0&&(this.clearcoatNormalMap=e[t.clearcoatNormalMap]||null),t.clearcoatNormalScale!==void 0&&(this.clearcoatNormalScale=new le().fromArray(t.clearcoatNormalScale)),t.diffuseRoughnessMap!==void 0&&(this.diffuseRoughnessMap=e[t.diffuseRoughnessMap]||null),t.iridescenceMap!==void 0&&(this.iridescenceMap=e[t.iridescenceMap]||null),t.iridescenceThicknessMap!==void 0&&(this.iridescenceThicknessMap=e[t.iridescenceThicknessMap]||null),t.transmissionMap!==void 0&&(this.transmissionMap=e[t.transmissionMap]||null),t.thicknessMap!==void 0&&(this.thicknessMap=e[t.thicknessMap]||null),t.anisotropyMap!==void 0&&(this.anisotropyMap=e[t.anisotropyMap]||null),t.sheenColorMap!==void 0&&(this.sheenColorMap=e[t.sheenColorMap]||null),t.sheenRoughnessMap!==void 0&&(this.sheenRoughnessMap=e[t.sheenRoughnessMap]||null),this}clone(){return new this.constructor().copy(this)}copy(t){this.name=t.name,this.blending=t.blending,this.side=t.side,this.vertexColors=t.vertexColors,this.opacity=t.opacity,this.transparent=t.transparent,this.blendSrc=t.blendSrc,this.blendDst=t.blendDst,this.blendEquation=t.blendEquation,this.blendSrcAlpha=t.blendSrcAlpha,this.blendDstAlpha=t.blendDstAlpha,this.blendEquationAlpha=t.blendEquationAlpha,this.blendColor.copy(t.blendColor),this.blendAlpha=t.blendAlpha,this.depthFunc=t.depthFunc,this.depthTest=t.depthTest,this.depthWrite=t.depthWrite,this.stencilWriteMask=t.stencilWriteMask,this.stencilFunc=t.stencilFunc,this.stencilRef=t.stencilRef,this.stencilFuncMask=t.stencilFuncMask,this.stencilFail=t.stencilFail,this.stencilZFail=t.stencilZFail,this.stencilZPass=t.stencilZPass,this.stencilWrite=t.stencilWrite;let e=t.clippingPlanes,i=null;if(e!==null){let n=e.length;i=new Array(n);for(let r=0;r!==n;++r)i[r]=e[r].clone()}return this.clippingPlanes=i,this.clipIntersection=t.clipIntersection,this.clipShadows=t.clipShadows,this.shadowSide=t.shadowSide,this.colorWrite=t.colorWrite,this.precision=t.precision,this.polygonOffset=t.polygonOffset,this.polygonOffsetFactor=t.polygonOffsetFactor,this.polygonOffsetUnits=t.polygonOffsetUnits,this.dithering=t.dithering,this.alphaTest=t.alphaTest,this.alphaHash=t.alphaHash,this.alphaToCoverage=t.alphaToCoverage,this.premultipliedAlpha=t.premultipliedAlpha,this.forceSinglePass=t.forceSinglePass,this.allowOverride=t.allowOverride,this.visible=t.visible,this.toneMapped=t.toneMapped,this.userData=JSON.parse(JSON.stringify(t.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(t){t===!0&&this.version++}};var sn=new z,yl=new z,Fr=new z,Or=new z,ma=class{constructor(t=new z,e=new z(0,0,-1)){this.origin=t,this.direction=e}set(t,e){return this.origin.copy(t),this.direction.copy(e),this}copy(t){return this.origin.copy(t.origin),this.direction.copy(t.direction),this}at(t,e){return e.copy(this.origin).addScaledVector(this.direction,t)}lookAt(t){return this.direction.copy(t).sub(this.origin).normalize(),this}recast(t){return this.origin.copy(this.at(t,sn)),this}closestPointToPoint(t,e){e.subVectors(t,this.origin);let i=e.dot(this.direction);return i<0?e.copy(this.origin):e.copy(this.origin).addScaledVector(this.direction,i)}distanceToPoint(t){return Math.sqrt(this.distanceSqToPoint(t))}distanceSqToPoint(t){let e=sn.subVectors(t,this.origin).dot(this.direction);return e<0?this.origin.distanceToSquared(t):(sn.copy(this.origin).addScaledVector(this.direction,e),sn.distanceToSquared(t))}distanceSqToSegment(t,e,i,n){yl.copy(t).add(e).multiplyScalar(.5),Fr.copy(e).sub(t).normalize(),Or.copy(this.origin).sub(yl);let r=t.distanceTo(e)*.5,a=-this.direction.dot(Fr),o=Or.dot(this.direction),l=-Or.dot(Fr),c=Or.lengthSq(),h=Math.abs(1-a*a),u,f,m,g;if(h>0)if(u=a*l-o,f=a*o-l,g=r*h,u>=0)if(f>=-g)if(f<=g){let x=1/h;u*=x,f*=x,m=u*(u+a*f+2*o)+f*(a*u+f+2*l)+c}else f=r,u=Math.max(0,-(a*f+o)),m=-u*u+f*(f+2*l)+c;else f=-r,u=Math.max(0,-(a*f+o)),m=-u*u+f*(f+2*l)+c;else f<=-g?(u=Math.max(0,-(-a*r+o)),f=u>0?-r:Math.min(Math.max(-r,-l),r),m=-u*u+f*(f+2*l)+c):f<=g?(u=0,f=Math.min(Math.max(-r,-l),r),m=f*(f+2*l)+c):(u=Math.max(0,-(a*r+o)),f=u>0?r:Math.min(Math.max(-r,-l),r),m=-u*u+f*(f+2*l)+c);else f=a>0?-r:r,u=Math.max(0,-(a*f+o)),m=-u*u+f*(f+2*l)+c;return i&&i.copy(this.origin).addScaledVector(this.direction,u),n&&n.copy(yl).addScaledVector(Fr,f),m}intersectSphere(t,e){if(t.radius<0)return null;sn.subVectors(t.center,this.origin);let i=sn.dot(this.direction),n=sn.dot(sn)-i*i,r=t.radius*t.radius;if(n>r)return null;let a=Math.sqrt(r-n),o=i-a,l=i+a;return l<0?null:o<0?this.at(l,e):this.at(o,e)}intersectsSphere(t){return t.radius<0?!1:this.distanceSqToPoint(t.center)<=t.radius*t.radius}distanceToPlane(t){let e=t.normal.dot(this.direction);if(e===0)return t.distanceToPoint(this.origin)===0?0:null;let i=-(this.origin.dot(t.normal)+t.constant)/e;return i>=0?i:null}intersectPlane(t,e){let i=this.distanceToPlane(t);return i===null?null:this.at(i,e)}intersectsPlane(t){let e=t.distanceToPoint(this.origin);return e===0||t.normal.dot(this.direction)*e<0}intersectBox(t,e){let i,n,r,a,o,l,c=1/this.direction.x,h=1/this.direction.y,u=1/this.direction.z,f=this.origin;return c>=0?(i=(t.min.x-f.x)*c,n=(t.max.x-f.x)*c):(i=(t.max.x-f.x)*c,n=(t.min.x-f.x)*c),h>=0?(r=(t.min.y-f.y)*h,a=(t.max.y-f.y)*h):(r=(t.max.y-f.y)*h,a=(t.min.y-f.y)*h),i>a||r>n||((r>i||isNaN(i))&&(i=r),(a<n||isNaN(n))&&(n=a),u>=0?(o=(t.min.z-f.z)*u,l=(t.max.z-f.z)*u):(o=(t.max.z-f.z)*u,l=(t.min.z-f.z)*u),i>l||o>n)||((o>i||i!==i)&&(i=o),(l<n||n!==n)&&(n=l),n<0)?null:this.at(i>=0?i:n,e)}intersectsBox(t){return this.intersectBox(t,sn)!==null}intersectTriangle(t,e,i,n,r){let a=this.origin,o=this.direction,l=o.x,c=o.y,h=o.z,u=t.x-a.x,f=t.y-a.y,m=t.z-a.z,g=e.x-a.x,x=e.y-a.y,d=e.z-a.z,p=i.x-a.x,y=i.y-a.y,v=i.z-a.z,S=Math.abs(l),A=Math.abs(c),b=Math.abs(h),_,M,R,T,P,D,L,U,O,V,B,j;if(S>=A&&S>=b?(R=l,D=u,O=g,j=p,l>=0?(_=c,M=h,T=f,P=m,L=x,U=d,V=y,B=v):(_=h,M=c,T=m,P=f,L=d,U=x,V=v,B=y)):A>=b?(R=c,D=f,O=x,j=y,c>=0?(_=h,M=l,T=m,P=u,L=d,U=g,V=v,B=p):(_=l,M=h,T=u,P=m,L=g,U=d,V=p,B=v)):(R=h,D=m,O=d,j=v,h>=0?(_=l,M=c,T=u,P=f,L=g,U=x,V=p,B=y):(_=c,M=l,T=f,P=u,L=x,U=g,V=y,B=p)),R===0)return null;let X=_/R,$=M/R,gt=1/R,Tt=T-X*D,Zt=P-$*D,Q=L-X*O,G=U-$*O,Y=V-X*j,rt=B-$*j,et=Y*G-rt*Q,ct=Tt*rt-Zt*Y,Ot=Q*Zt-G*Tt;if(n){if(et<0||ct<0||Ot<0)return null}else if((et<0||ct<0||Ot<0)&&(et>0||ct>0||Ot>0))return null;let bt=et+ct+Ot;if(bt===0)return null;let Gt=gt*(et*D+ct*O+Ot*j);return(bt>0?Gt<0:Gt>0)?null:this.at(Gt/bt,r)}applyMatrix4(t){return this.origin.applyMatrix4(t),this.direction.transformDirection(t),this}equals(t){return t.origin.equals(this.origin)&&t.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},ga=class extends kn{constructor(t){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new me(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new vs,this.combine=Nl,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.specularMap=t.specularMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.combine=t.combine,this.reflectivity=t.reflectivity,this.refractionRatio=t.refractionRatio,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.fog=t.fog,this}},fh=new ve,Fn=new ma,Br=new Ms,dh=new z,kr=new z,zr=new z,Gr=new z,ph=new z,mh=new z,gh=new z,Hr=new le,Vr=new le,Wr=new le,Ml=new Me,qr=new Me,xh=new z,Xr=new z,be=class extends an{constructor(t=new Le,e=new ga){super(),this.isMesh=!0,this.type="Mesh",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),t.morphTargetInfluences!==void 0?this.morphTargetInfluences=t.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,t.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},t.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this.count=t.count,this}updateMorphTargets(){let e=this.geometry.morphAttributes,i=Object.keys(e);if(i.length>0){let n=e[i[0]];if(n!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=n.length;r<a;r++){let o=n[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}getVertexPosition(t,e){return this.getVertexAttribute("position",t,e)}getVertexAttribute(t,e,i){let n=this.geometry,r=n.attributes[t],a=n.morphAttributes[t],o=n.morphTargetsRelative;i.fromBufferAttribute(r,e);let l=this.morphTargetInfluences;if(a&&l){qr.setScalar(0);for(let c=0,h=a.length;c<h;c++){let u=l[c];u!==0&&(Ml.fromBufferAttribute(a[c],e),o?qr.addScaledVector(Ml,u):qr.addScaledVector(Ml.sub(i),u))}i.add(qr)}return i}intersectsFrustum(t){return t.intersectsObject(this)}raycast(t,e){let i=this.geometry,n=this.material,r=this.matrixWorld;n!==void 0&&(i.boundingSphere===null&&i.computeBoundingSphere(),Br.copy(i.boundingSphere),Br.applyMatrix4(r),Fn.copy(t.ray).recast(t.near),!(Br.containsPoint(Fn.origin)===!1&&(Fn.intersectSphere(Br,dh)===null||Fn.origin.distanceToSquared(dh)>(t.far-t.near)**2))&&(fh.copy(r).invert(),Fn.copy(t.ray).applyMatrix4(fh),!(i.boundingBox!==null&&Fn.intersectsBox(i.boundingBox)===!1)&&this._computeIntersections(t,e,Fn)))}_computeIntersections(t,e,i){let n,r=this.geometry,a=this.material,o=r.index,l=r.attributes.position,c=r.attributes.uv,h=r.attributes.uv1,u=r.attributes.normal,f=r.groups,m=r.drawRange;if(o!==null)if(Array.isArray(a))for(let g=0,x=f.length;g<x;g++){let d=f[g],p=a[d.materialIndex],y=Math.max(d.start,m.start),v=Math.min(o.count,Math.min(d.start+d.count,m.start+m.count));for(let S=y,A=v;S<A;S+=3){let b=o.getX(S),_=o.getX(S+1),M=o.getX(S+2);n=Yr(this,p,t,i,c,h,u,b,_,M),n&&(n.faceIndex=Math.floor(S/3),n.face.materialIndex=d.materialIndex,e.push(n))}}else{let g=Math.max(0,m.start),x=Math.min(o.count,m.start+m.count);for(let d=g,p=x;d<p;d+=3){let y=o.getX(d),v=o.getX(d+1),S=o.getX(d+2);n=Yr(this,a,t,i,c,h,u,y,v,S),n&&(n.faceIndex=Math.floor(d/3),e.push(n))}}else if(l!==void 0)if(Array.isArray(a))for(let g=0,x=f.length;g<x;g++){let d=f[g],p=a[d.materialIndex],y=Math.max(d.start,m.start),v=Math.min(l.count,Math.min(d.start+d.count,m.start+m.count));for(let S=y,A=v;S<A;S+=3){let b=S,_=S+1,M=S+2;n=Yr(this,p,t,i,c,h,u,b,_,M),n&&(n.faceIndex=Math.floor(S/3),n.face.materialIndex=d.materialIndex,e.push(n))}}else{let g=Math.max(0,m.start),x=Math.min(l.count,m.start+m.count);for(let d=g,p=x;d<p;d+=3){let y=d,v=d+1,S=d+2;n=Yr(this,a,t,i,c,h,u,y,v,S),n&&(n.faceIndex=Math.floor(d/3),e.push(n))}}}};function vd(s,t,e,i,n,r,a,o){let l;if(t.side===ri?l=i.intersectTriangle(a,r,n,!0,o):l=i.intersectTriangle(n,r,a,t.side===Ni,o),l===null)return null;Xr.copy(o),Xr.applyMatrix4(s.matrixWorld);let c=e.ray.origin.distanceTo(Xr);return c<e.near||c>e.far?null:{distance:c,point:Xr.clone(),object:s}}function Yr(s,t,e,i,n,r,a,o,l,c){s.getVertexAttribute("position",o,kr),s.getVertexAttribute("position",l,zr),s.getVertexAttribute("position",c,Gr);let h=vd(s,t,e,i,kr,zr,Gr,xh);if(h){let u=new z;$s.getBarycoord(xh,kr,zr,Gr,u),n&&(s.getVertexAttribute("uv",o,Hr),s.getVertexAttribute("uv",l,Vr),s.getVertexAttribute("uv",c,Wr),h.uv=new le().addScaledVector(Hr,u.x).addScaledVector(Vr,u.y).addScaledVector(Wr,u.z)),r&&(s.getVertexAttribute("uv1",o,Hr),s.getVertexAttribute("uv1",l,Vr),s.getVertexAttribute("uv1",c,Wr),h.uv1=new le().addScaledVector(Hr,u.x).addScaledVector(Vr,u.y).addScaledVector(Wr,u.z)),a&&(s.getVertexAttribute("normal",o,ph),s.getVertexAttribute("normal",l,mh),s.getVertexAttribute("normal",c,gh),h.normal=new z().addScaledVector(ph,u.x).addScaledVector(mh,u.y).addScaledVector(gh,u.z),h.normal.dot(i.direction)>0&&h.normal.multiplyScalar(-1));let f={a:o,b:l,c,normal:new z,materialIndex:0};$s.getNormal(kr,zr,Gr,f.normal),h.face=f,h.barycoord=u}return h}var Ss=class extends li{constructor(t=null,e=1,i=1,n,r,a,o,l,c=ye,h=ye,u,f){super(null,a,o,l,c,h,n,r,u,f),this.isDataTexture=!0,this.image={data:t,width:e,height:i},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var On=new Ms,yd=new le(.5,.5),Zr=new z,ln=class{constructor(t=new Pi,e=new Pi,i=new Pi,n=new Pi,r=new Pi,a=new Pi){this.planes=[t,e,i,n,r,a]}set(t,e,i,n,r,a){let o=this.planes;return o[0].copy(t),o[1].copy(e),o[2].copy(i),o[3].copy(n),o[4].copy(r),o[5].copy(a),this}copy(t){let e=this.planes;for(let i=0;i<6;i++)e[i].copy(t.planes[i]);return this}setFromProjectionMatrix(t,e=vi,i=!1){let n=this.planes,r=t.elements,a=r[0],o=r[1],l=r[2],c=r[3],h=r[4],u=r[5],f=r[6],m=r[7],g=r[8],x=r[9],d=r[10],p=r[11],y=r[12],v=r[13],S=r[14],A=r[15];if(n[0].setComponents(c-a,m-h,p-g,A-y).normalize(),n[1].setComponents(c+a,m+h,p+g,A+y).normalize(),n[2].setComponents(c+o,m+u,p+x,A+v).normalize(),n[3].setComponents(c-o,m-u,p-x,A-v).normalize(),i)n[4].setComponents(l,f,d,S).normalize(),n[5].setComponents(c-l,m-f,p-d,A-S).normalize();else if(n[4].setComponents(c-l,m-f,p-d,A-S).normalize(),e===vi)n[5].setComponents(c+l,m+f,p+d,A+S).normalize();else if(e===Xs)n[5].setComponents(l,f,d,S).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+e);return this}intersectsObject(t){if(t.boundingSphere!==void 0)t.boundingSphere===null&&t.computeBoundingSphere(),On.copy(t.boundingSphere).applyMatrix4(t.matrixWorld);else{let e=t.geometry;e.boundingSphere===null&&e.computeBoundingSphere(),On.copy(e.boundingSphere).applyMatrix4(t.matrixWorld)}return this.intersectsSphere(On)}intersectsSprite(t){On.center.set(0,0,0);let e=yd.distanceTo(t.center);return On.radius=.7071067811865476+e,On.applyMatrix4(t.matrixWorld),this.intersectsSphere(On)}intersectsSphere(t){let e=this.planes,i=t.center,n=-t.radius;for(let r=0;r<6;r++)if(e[r].distanceToPoint(i)<n)return!1;return!0}intersectsBox(t){let e=this.planes;for(let i=0;i<6;i++){let n=e[i];if(Zr.x=n.normal.x>0?t.max.x:t.min.x,Zr.y=n.normal.y>0?t.max.y:t.min.y,Zr.z=n.normal.z>0?t.max.z:t.min.z,n.distanceToPoint(Zr)<0)return!1}return!0}containsPoint(t){let e=this.planes;for(let i=0;i<6;i++)if(e[i].distanceToPoint(t)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}},_h=new ve,xa=class s{constructor(){this.coordinateSystem=vi,this._frustums=[],this._count=0}setFromArrayCamera(t){let e=t.cameras,i=this._frustums;for(let n=0;n<e.length;n++){let r=e[n];_h.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),i[n]===void 0&&(i[n]=new ln),i[n].setFromProjectionMatrix(_h,r.coordinateSystem,r.reversedDepth)}return this._count=e.length,this}getFrustum(t){return this._frustums[t]}intersectsObject(t){let e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].intersectsObject(t))return!0;return!1}intersectsSprite(t){let e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].intersectsSprite(t))return!0;return!1}intersectsSphere(t){let e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].intersectsSphere(t))return!0;return!1}intersectsBox(t){let e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].intersectsBox(t))return!0;return!1}containsPoint(t){let e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].containsPoint(t))return!0;return!1}copy(t){this.coordinateSystem=t.coordinateSystem;let e=this._frustums,i=t._frustums;for(let n=0;n<t._count;n++)e[n]===void 0&&(e[n]=new ln),e[n].copy(i[n]);return this._count=t._count,this}clone(){return new s().copy(this)}};var tr=class extends li{constructor(t=[],e=hn,i,n,r,a,o,l,c,h){super(t,e,i,n,r,a,o,l,c,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(t){this.image=t}};var Li=class extends li{constructor(t,e,i=mi,n,r,a,o=ye,l=ye,c,h=Vi,u=1){if(h!==Vi&&h!==Zi)throw new Error("THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat");let f={width:t,height:e,depth:u};super(f,n,r,a,o,l,h,i,c),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(t){return super.copy(t),this.source=new _s(Object.assign({},t.image)),this.compareFunction=t.compareFunction,this}toJSON(t){let e=super.toJSON(t);return e.compareFunction=this.compareFunction,e}},er=class extends Li{constructor(t,e=mi,i=hn,n,r,a=ye,o=ye,l,c=Vi){let h={width:t,height:t,depth:1},u=[h,h,h,h,h,h];super(t,t,e,i,n,r,a,o,l,c),this.image=u,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(t){this.image=t}},ir=class extends li{constructor(t=null){super(),this.sourceTexture=t,this.isExternalTexture=!0}copy(t){return super.copy(t),this.sourceTexture=t.sourceTexture,this}},bs=class s extends Le{constructor(t=1,e=1,i=1,n=1,r=1,a=1){super(),this.type="BoxGeometry",this.parameters={width:t,height:e,depth:i,widthSegments:n,heightSegments:r,depthSegments:a};let o=this;n=Math.floor(n),r=Math.floor(r),a=Math.floor(a);let l=[],c=[],h=[],u=[],f=0,m=0;g("z","y","x",-1,-1,i,e,t,a,r,0),g("z","y","x",1,-1,i,e,-t,a,r,1),g("x","z","y",1,1,t,i,e,n,a,2),g("x","z","y",1,-1,t,i,-e,n,a,3),g("x","y","z",1,-1,t,e,i,n,r,4),g("x","y","z",-1,-1,t,e,-i,n,r,5),this.setIndex(l),this.setAttribute("position",new yi(c,3)),this.setAttribute("normal",new yi(h,3)),this.setAttribute("uv",new yi(u,2));function g(x,d,p,y,v,S,A,b,_,M,R){let T=S/_,P=A/M,D=S/2,L=A/2,U=b/2,O=_+1,V=M+1,B=0,j=0,X=new z;for(let $=0;$<V;$++){let gt=$*P-L;for(let Tt=0;Tt<O;Tt++){let Zt=Tt*T-D;X[x]=Zt*y,X[d]=gt*v,X[p]=U,c.push(X.x,X.y,X.z),X[x]=0,X[d]=0,X[p]=b>0?1:-1,h.push(X.x,X.y,X.z),u.push(Tt/_),u.push(1-$/M),B+=1}}for(let $=0;$<M;$++)for(let gt=0;gt<_;gt++){let Tt=f+gt+O*$,Zt=f+gt+O*($+1),Q=f+(gt+1)+O*($+1),G=f+(gt+1)+O*$;l.push(Tt,Zt,G),l.push(Zt,Q,G),j+=6}o.addGroup(m,j,R),m+=j,f+=B}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new s(t.width,t.height,t.depth,t.widthSegments,t.heightSegments,t.depthSegments)}};var nr=class s extends Le{constructor(t=1,e=1,i=1,n=1){super(),this.type="PlaneGeometry",this.parameters={width:t,height:e,widthSegments:i,heightSegments:n};let r=t/2,a=e/2,o=Math.floor(i),l=Math.floor(n),c=o+1,h=l+1,u=t/o,f=e/l,m=[],g=[],x=[],d=[];for(let p=0;p<h;p++){let y=p*f-a;for(let v=0;v<c;v++){let S=v*u-r;g.push(S,-y,0),x.push(0,0,1),d.push(v/o),d.push(1-p/l)}}for(let p=0;p<l;p++)for(let y=0;y<o;y++){let v=y+c*p,S=y+c*(p+1),A=y+1+c*(p+1),b=y+1+c*p;m.push(v,S,b),m.push(S,A,b)}this.setIndex(m),this.setAttribute("position",new yi(g,3)),this.setAttribute("normal",new yi(x,3)),this.setAttribute("uv",new yi(d,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new s(t.width,t.height,t.widthSegments,t.heightSegments)}};function Zn(s){let t={};for(let e in s){t[e]={};for(let i in s[e]){let n=s[e][i];if(vh(n))n.isRenderTargetTexture?(Xt("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),t[e][i]=null):t[e][i]=n.clone();else if(Array.isArray(n))if(vh(n[0])){let r=[];for(let a=0,o=n.length;a<o;a++)r[a]=n[a].clone();t[e][i]=r}else t[e][i]=n.slice();else t[e][i]=n}}return t}function Qe(s){let t={};for(let e=0;e<s.length;e++){let i=Zn(s[e]);for(let n in i)t[n]=i[n]}return t}function vh(s){return s&&(s.isColor||s.isMatrix3||s.isMatrix4||s.isVector2||s.isVector3||s.isVector4||s.isTexture||s.isQuaternion)}function Md(s){let t=[];for(let e=0;e<s.length;e++)t.push(s[e].clone());return t}function ec(s){let t=s.getRenderTarget();return t===null?s.outputColorSpace:t.isXRRenderTarget===!0?t.texture.colorSpace:re.workingColorSpace}var cu={clone:Zn,merge:Qe},Sd=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,bd=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,Mi=class extends kn{constructor(t){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=Sd,this.fragmentShader=bd,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,t!==void 0&&this.setValues(t)}copy(t){return super.copy(t),this.fragmentShader=t.fragmentShader,this.vertexShader=t.vertexShader,this.uniforms=Zn(t.uniforms),this.uniformsGroups=Md(t.uniformsGroups),this.defines=Object.assign({},t.defines),this.linewidth=t.linewidth,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.fog=t.fog,this.lights=t.lights,this.clipping=t.clipping,this.extensions=Object.assign({},t.extensions),this.glslVersion=t.glslVersion,this.defaultAttributeValues=Object.assign({},t.defaultAttributeValues),this.index0AttributeName=t.index0AttributeName,this.uniformsNeedUpdate=t.uniformsNeedUpdate,this}toJSON(t){let e=super.toJSON(t);e.glslVersion=this.glslVersion,e.uniforms={};for(let n in this.uniforms){let a=this.uniforms[n].value;a&&a.isTexture?e.uniforms[n]={type:"t",value:a.toJSON(t).uuid}:a&&a.isColor?e.uniforms[n]={type:"c",value:a.getHex()}:a&&a.isVector2?e.uniforms[n]={type:"v2",value:a.toArray()}:a&&a.isVector3?e.uniforms[n]={type:"v3",value:a.toArray()}:a&&a.isVector4?e.uniforms[n]={type:"v4",value:a.toArray()}:a&&a.isMatrix3?e.uniforms[n]={type:"m3",value:a.toArray()}:a&&a.isMatrix4?e.uniforms[n]={type:"m4",value:a.toArray()}:e.uniforms[n]={value:a}}Object.keys(this.defines).length>0&&(e.defines=this.defines),e.vertexShader=this.vertexShader,e.fragmentShader=this.fragmentShader,e.lights=this.lights,e.clipping=this.clipping;let i={};for(let n in this.extensions)this.extensions[n]===!0&&(i[n]=!0);return Object.keys(i).length>0&&(e.extensions=i),e}fromJSON(t,e){if(super.fromJSON(t,e),t.uniforms!==void 0)for(let i in t.uniforms){let n=t.uniforms[i];switch(this.uniforms[i]={},n.type){case"t":this.uniforms[i].value=e[n.value]||null;break;case"c":this.uniforms[i].value=new me().setHex(n.value);break;case"v2":this.uniforms[i].value=new le().fromArray(n.value);break;case"v3":this.uniforms[i].value=new z().fromArray(n.value);break;case"v4":this.uniforms[i].value=new Me().fromArray(n.value);break;case"m3":this.uniforms[i].value=new Yt().fromArray(n.value);break;case"m4":this.uniforms[i].value=new ve().fromArray(n.value);break;default:this.uniforms[i].value=n.value}}if(t.defines!==void 0&&(this.defines=t.defines),t.vertexShader!==void 0&&(this.vertexShader=t.vertexShader),t.fragmentShader!==void 0&&(this.fragmentShader=t.fragmentShader),t.glslVersion!==void 0&&(this.glslVersion=t.glslVersion),t.extensions!==void 0)for(let i in t.extensions)this.extensions[i]=t.extensions[i];return t.lights!==void 0&&(this.lights=t.lights),t.clipping!==void 0&&(this.clipping=t.clipping),this}},_a=class extends Mi{constructor(t){super(t),this.isRawShaderMaterial=!0,this.type="RawShaderMaterial"}};var va=class extends kn{constructor(t){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=Zh,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(t)}copy(t){return super.copy(t),this.depthPacking=t.depthPacking,this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this}},ya=class extends kn{constructor(t){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(t)}copy(t){return super.copy(t),this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this}};function us(s,t){return!s||s.constructor===t?s:typeof t.BYTES_PER_ELEMENT=="number"?new t(s):Array.prototype.slice.call(s)}function Kr(s){return s!==void 0&&s.inTangents!==void 0&&s.outTangents!==void 0}var yn=class{constructor(t,e,i,n){this.parameterPositions=t,this._cachedIndex=0,this.resultBuffer=n!==void 0?n:new e.constructor(i),this.sampleValues=e,this.valueSize=i,this.settings=null,this.DefaultSettings_={}}evaluate(t){let e=this.parameterPositions,i=this._cachedIndex,n=e[i],r=e[i-1];i:{t:{let a;e:{n:if(!(t<n)){for(let o=i+2;;){if(n===void 0){if(t<r)break n;return i=e.length,this._cachedIndex=i,this.copySampleValue_(i-1)}if(i===o)break;if(r=n,n=e[++i],t<n)break t}a=e.length;break e}if(!(t>=r)){let o=e[1];t<o&&(i=2,r=o);for(let l=i-2;;){if(r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(i===l)break;if(n=r,r=e[--i-1],t>=r)break t}a=i,i=0;break e}break i}for(;i<a;){let o=i+a>>>1;t<e[o]?a=o:i=o+1}if(n=e[i],r=e[i-1],r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===void 0)return i=e.length,this._cachedIndex=i,this.copySampleValue_(i-1)}this._cachedIndex=i,this.intervalChanged_(i,r,n)}return this.interpolate_(i,r,t,n)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(t){let e=this.resultBuffer,i=this.sampleValues,n=this.valueSize,r=t*n;for(let a=0;a!==n;++a)e[a]=i[r+a];return e}interpolate_(){throw new Error("THREE.Interpolant: Call to abstract method.")}intervalChanged_(){}},Ma=class extends yn{constructor(t,e,i,n){super(t,e,i,n),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:bl,endingEnd:bl}}intervalChanged_(t,e,i){let n=this.parameterPositions,r=t-2,a=t+1,o=n[r],l=n[a];if(o===void 0)switch(this.getSettings_().endingStart){case wl:r=t,o=2*e-i;break;case Al:r=n.length-2,o=e+n[r]-n[r+1];break;default:r=t,o=i}if(l===void 0)switch(this.getSettings_().endingEnd){case wl:a=t,l=2*i-e;break;case Al:a=1,l=i+n[1]-n[0];break;default:a=t-1,l=e}let c=(i-e)*.5,h=this.valueSize;this._weightPrev=c/(e-o),this._weightNext=c/(l-i),this._offsetPrev=r*h,this._offsetNext=a*h}interpolate_(t,e,i,n){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,h=this._offsetPrev,u=this._offsetNext,f=this._weightPrev,m=this._weightNext,g=(i-e)/(n-e),x=g*g,d=x*g,p=-f*d+2*f*x-f*g,y=(1+f)*d+(-1.5-2*f)*x+(-.5+f)*g+1,v=(-1-m)*d+(1.5+m)*x+.5*g,S=m*d-m*x;for(let A=0;A!==o;++A)r[A]=p*a[h+A]+y*a[c+A]+v*a[l+A]+S*a[u+A];return r}},Sa=class extends yn{constructor(t,e,i,n){super(t,e,i,n)}interpolate_(t,e,i,n){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,h=(i-e)/(n-e),u=1-h;for(let f=0;f!==o;++f)r[f]=a[c+f]*u+a[l+f]*h;return r}},ba=class extends yn{constructor(t,e,i,n){super(t,e,i,n)}interpolate_(t){return this.copySampleValue_(t-1)}},wa=class extends yn{interpolate_(t,e,i,n){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,h=this.inTangents,u=this.outTangents;if(!h||!u){let g=(i-e)/(n-e),x=1-g;for(let d=0;d!==o;++d)r[d]=a[c+d]*x+a[l+d]*g;return r}let f=o*2,m=t-1;for(let g=0;g!==o;++g){let x=a[c+g],d=a[l+g],p=m*f+g*2,y=u[p],v=u[p+1],S=t*f+g*2,A=h[S],b=h[S+1],_=Ad(i,e,y,A,n);r[g]=hu(_,x,v,b,d)}return r}};function hu(s,t,e,i,n){let r=1-s;return r*r*r*t+3*r*r*s*e+3*r*s*s*i+s*s*s*n}function wd(s,t,e,i,n){let r=1-s;return 3*r*r*(e-t)+6*r*s*(i-e)+3*s*s*(n-i)}function Ad(s,t,e,i,n){let r=(s-t)/(n-t);for(let a=0;a<8;a++){let o=hu(r,t,e,i,n)-s;if(Math.abs(o)<1e-10)break;let l=wd(r,t,e,i,n);if(Math.abs(l)<1e-10)break;r=Math.max(0,Math.min(1,r-o/l))}return r}var di=class{constructor(t,e,i,n){if(t===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(e===void 0||e.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+t);this.name=t,this.times=us(e,this.TimeBufferType),this.values=us(i,this.ValueBufferType),this.setInterpolation(n||this.DefaultInterpolation)}static toJSON(t){let e=t.constructor,i;if(e.toJSON!==this.toJSON)i=e.toJSON(t);else{i={name:t.name,times:us(t.times,Array),values:us(t.values,Array)};let n=t.getInterpolation();n!==t.DefaultInterpolation&&(i.interpolation=n),Kr(t.settings)&&(i.settings={inTangents:us(t.settings.inTangents,Array),outTangents:us(t.settings.outTangents,Array)})}return i.type=t.ValueTypeName,i}InterpolantFactoryMethodDiscrete(t){return new ba(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodLinear(t){return new Sa(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodSmooth(t){return new Ma(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodBezier(t){let e=new wa(this.times,this.values,this.getValueSize(),t);return this.settings&&(e.inTangents=this.settings.inTangents,e.outTangents=this.settings.outTangents),e}setInterpolation(t){let e;switch(t){case Ws:e=this.InterpolantFactoryMethodDiscrete;break;case ca:e=this.InterpolantFactoryMethodLinear;break;case Qr:e=this.InterpolantFactoryMethodSmooth;break;case Sl:e=this.InterpolantFactoryMethodBezier;break}if(e===void 0){let i="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(t!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error(i);return Xt("KeyframeTrack:",i),this}return this.createInterpolant=e,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return Ws;case this.InterpolantFactoryMethodLinear:return ca;case this.InterpolantFactoryMethodSmooth:return Qr;case this.InterpolantFactoryMethodBezier:return Sl}}getValueSize(){return this.values.length/this.times.length}shift(t){if(t!==0){let e=this.times;for(let i=0,n=e.length;i!==n;++i)e[i]+=t;Kr(this.settings)&&(yh(this.settings.inTangents,t),yh(this.settings.outTangents,t))}return this}scale(t){if(t!==1){let e=this.times;for(let i=0,n=e.length;i!==n;++i)e[i]*=t;Kr(this.settings)&&(Mh(this.settings.inTangents,t),Mh(this.settings.outTangents,t))}return this}trim(t,e){let i=this.times,n=i.length,r=0,a=n-1;for(;r!==n&&i[r]<t;)++r;for(;a!==-1&&i[a]>e;)--a;if(++a,r!==0||a!==n){r>=a&&(a=Math.max(a,1),r=a-1);let o=this.getValueSize();this.times=i.slice(r,a),this.values=this.values.slice(r*o,a*o)}return this}validate(){let t=!0,e=this.getValueSize();e-Math.floor(e)!==0&&(Wt("KeyframeTrack: Invalid value size in track.",this),t=!1);let i=this.times,n=this.values,r=i.length;r===0&&(Wt("KeyframeTrack: Track is empty.",this),t=!1);let a=null;for(let o=0;o!==r;o++){let l=i[o];if(typeof l=="number"&&isNaN(l)){Wt("KeyframeTrack: Time is not a valid number.",this,o,l),t=!1;break}if(a!==null&&a>l){Wt("KeyframeTrack: Out of order keys.",this,o,l,a),t=!1;break}a=l}if(n!==void 0&&td(n))for(let o=0,l=n.length;o!==l;++o){let c=n[o];if(isNaN(c)){Wt("KeyframeTrack: Value is not a valid number.",this,o,c),t=!1;break}}return t}optimize(){let t=this.times.slice(),e=this.values.slice(),i=this.getValueSize(),n=this.getInterpolation()===Qr,r=t.length-1,a=1;for(let o=1;o<r;++o){let l=!1,c=t[o],h=t[o+1];if(c!==h&&(o!==1||c!==t[0]))if(n)l=!0;else{let u=o*i,f=u-i,m=u+i;for(let g=0;g!==i;++g){let x=e[u+g];if(x!==e[f+g]||x!==e[m+g]){l=!0;break}}}if(l){if(o!==a){t[a]=t[o];let u=o*i,f=a*i;for(let m=0;m!==i;++m)e[f+m]=e[u+m]}++a}}if(r>0){t[a]=t[r];for(let o=r*i,l=a*i,c=0;c!==i;++c)e[l+c]=e[o+c];++a}return a!==t.length?(this.times=t.slice(0,a),this.values=e.slice(0,a*i)):(this.times=t,this.values=e),this}clone(){let t=this.times.slice(),e=this.values.slice(),i=this.constructor,n=new i(this.name,t,e);return n.createInterpolant=this.createInterpolant,Kr(this.settings)&&(n.settings={inTangents:this.settings.inTangents.slice(),outTangents:this.settings.outTangents.slice()}),n}};function yh(s,t){for(let e=0,i=s.length;e!==i;e+=2)s[e]+=t}function Mh(s,t){for(let e=0,i=s.length;e!==i;e+=2)s[e]*=t}di.prototype.ValueTypeName="";di.prototype.TimeBufferType=Float32Array;di.prototype.ValueBufferType=Float32Array;di.prototype.DefaultInterpolation=ca;var Mn=class extends di{constructor(t,e,i){super(t,e,i)}};Mn.prototype.ValueTypeName="bool";Mn.prototype.ValueBufferType=Array;Mn.prototype.DefaultInterpolation=Ws;Mn.prototype.InterpolantFactoryMethodLinear=void 0;Mn.prototype.InterpolantFactoryMethodSmooth=void 0;var Aa=class extends di{constructor(t,e,i,n){super(t,e,i,n)}};Aa.prototype.ValueTypeName="color";var Ea=class extends di{constructor(t,e,i,n){super(t,e,i,n)}};Ea.prototype.ValueTypeName="number";var Ta=class extends yn{constructor(t,e,i,n){super(t,e,i,n)}interpolate_(t,e,i,n){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=(i-e)/(n-e),c=t*o;for(let h=c+o;c!==h;c+=4)qi.slerpFlat(r,0,a,c-o,a,c,l);return r}},sr=class extends di{constructor(t,e,i,n){super(t,e,i,n)}InterpolantFactoryMethodLinear(t){return new Ta(this.times,this.values,this.getValueSize(),t)}};sr.prototype.ValueTypeName="quaternion";sr.prototype.InterpolantFactoryMethodSmooth=void 0;var Sn=class extends di{constructor(t,e,i){super(t,e,i)}};Sn.prototype.ValueTypeName="string";Sn.prototype.ValueBufferType=Array;Sn.prototype.DefaultInterpolation=Ws;Sn.prototype.InterpolantFactoryMethodLinear=void 0;Sn.prototype.InterpolantFactoryMethodSmooth=void 0;var Ra=class extends di{constructor(t,e,i,n){super(t,e,i,n)}};Ra.prototype.ValueTypeName="vector";var Ca=class{constructor(t,e,i){let n=this,r=!1,a=0,o=0,l,c=[];this.onStart=void 0,this.onLoad=t,this.onProgress=e,this.onError=i,this._abortController=null,this.itemStart=function(h){o++,r===!1&&n.onStart!==void 0&&n.onStart(h,a,o),r=!0},this.itemEnd=function(h){a++,n.onProgress!==void 0&&n.onProgress(h,a,o),a===o&&(r=!1,n.onLoad!==void 0&&n.onLoad())},this.itemError=function(h){n.onError!==void 0&&n.onError(h)},this.resolveURL=function(h){return h=h.normalize("NFC"),l?l(h):h},this.setURLModifier=function(h){return l=h,this},this.addHandler=function(h,u){return c.push(h,u),this},this.removeHandler=function(h){let u=c.indexOf(h);return u!==-1&&c.splice(u,2),this},this.getHandler=function(h){for(let u=0,f=c.length;u<f;u+=2){let m=c[u],g=c[u+1];if(m.global&&(m.lastIndex=0),m.test(h))return g}return null},this.abort=function(){return this.abortController.abort(),this._abortController=null,this}}get abortController(){return this._abortController||(this._abortController=new AbortController),this._abortController}},uu=new Ca,Ia=class{constructor(t){this.manager=t!==void 0?t:uu,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={},this.priority="auto",this.cache="default",typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}load(){}loadAsync(t,e){let i=this;return new Promise(function(n,r){i.load(t,n,e,r)})}parse(){}setCrossOrigin(t){return this.crossOrigin=t,this}setWithCredentials(t){return this.withCredentials=t,this}setPath(t){return this.path=t,this}setResourcePath(t){return this.resourcePath=t,this}setRequestHeader(t){return this.requestHeader=t,this}setPriority(t){return this.priority=t,this}setCache(t){return this.cache=t,this}abort(){return this}};Ia.DEFAULT_MATERIAL_NAME="__DEFAULT";var Jr=new z,$r=new qi,zi=new z,rr=class extends an{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new ve,this.projectionMatrix=new ve,this.projectionMatrixInverse=new ve,this.coordinateSystem=vi,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(t,e){return super.copy(t,e),this.matrixWorldInverse.copy(t.matrixWorldInverse),this.projectionMatrix.copy(t.projectionMatrix),this.projectionMatrixInverse.copy(t.projectionMatrixInverse),this.coordinateSystem=t.coordinateSystem,this}getWorldDirection(t){return super.getWorldDirection(t).negate()}updateMatrixWorld(t){super.updateMatrixWorld(t),this.matrixWorld.decompose(Jr,$r,zi),zi.x===1&&zi.y===1&&zi.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(Jr,$r,zi.set(1,1,1)).invert()}updateWorldMatrix(t,e,i=!1){let n=super.updateWorldMatrix(t,e,i);return this.matrixWorld.decompose(Jr,$r,zi),zi.x===1&&zi.y===1&&zi.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(Jr,$r,zi.set(1,1,1)).invert(),n}clone(){return new this.constructor().copy(this)}},vn=new z,Sh=new le,bh=new le,ni=class extends rr{constructor(t=50,e=1,i=.1,n=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=t,this.zoom=1,this.near=i,this.far=n,this.focus=10,this.aspect=e,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.fov=t.fov,this.zoom=t.zoom,this.near=t.near,this.far=t.far,this.focus=t.focus,this.aspect=t.aspect,this.view=t.view===null?null:Object.assign({},t.view),this.filmGauge=t.filmGauge,this.filmOffset=t.filmOffset,this}setFocalLength(t){let e=.5*this.getFilmHeight()/t;this.fov=ha*2*Math.atan(e),this.updateProjectionMatrix()}getFocalLength(){let t=Math.tan(Qo*.5*this.fov);return .5*this.getFilmHeight()/t}getEffectiveFOV(){return ha*2*Math.atan(Math.tan(Qo*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(t,e,i){vn.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),e.set(vn.x,vn.y).multiplyScalar(-t/vn.z),vn.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),i.set(vn.x,vn.y).multiplyScalar(-t/vn.z)}getViewSize(t,e){return this.getViewBounds(t,Sh,bh),e.subVectors(bh,Sh)}setViewOffset(t,e,i,n,r,a){this.aspect=t/e,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=i,this.view.offsetY=n,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let t=this.near,e=t*Math.tan(Qo*.5*this.fov)/this.zoom,i=2*e,n=this.aspect*i,r=-.5*n,a=this.view;if(this.view!==null&&this.view.enabled){let l=a.fullWidth,c=a.fullHeight;r+=a.offsetX*n/l,e-=a.offsetY*i/c,n*=a.width/l,i*=a.height/c}let o=this.filmOffset;o!==0&&(r+=t*o/this.getFilmWidth()),this.projectionMatrix.makePerspective(r,r+n,e,e-i,t,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){let e=super.toJSON(t);return e.object.fov=this.fov,e.object.zoom=this.zoom,e.object.near=this.near,e.object.far=this.far,e.object.focus=this.focus,e.object.aspect=this.aspect,this.view!==null&&(e.object.view=Object.assign({},this.view)),e.object.filmGauge=this.filmGauge,e.object.filmOffset=this.filmOffset,e}};var zn=class extends rr{constructor(t=-1,e=1,i=1,n=-1,r=.1,a=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=t,this.right=e,this.top=i,this.bottom=n,this.near=r,this.far=a,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.left=t.left,this.right=t.right,this.top=t.top,this.bottom=t.bottom,this.near=t.near,this.far=t.far,this.zoom=t.zoom,this.view=t.view===null?null:Object.assign({},t.view),this}setViewOffset(t,e,i,n,r,a){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=i,this.view.offsetY=n,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let t=(this.right-this.left)/(2*this.zoom),e=(this.top-this.bottom)/(2*this.zoom),i=(this.right+this.left)/2,n=(this.top+this.bottom)/2,r=i-t,a=i+t,o=n+e,l=n-e;if(this.view!==null&&this.view.enabled){let c=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;r+=c*this.view.offsetX,a=r+c*this.view.width,o-=h*this.view.offsetY,l=o-h*this.view.height}this.projectionMatrix.makeOrthographic(r,a,o,l,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){let e=super.toJSON(t);return e.object.zoom=this.zoom,e.object.left=this.left,e.object.right=this.right,e.object.top=this.top,e.object.bottom=this.bottom,e.object.near=this.near,e.object.far=this.far,this.view!==null&&(e.object.view=Object.assign({},this.view)),e}};var Gn=class extends Le{constructor(){super(),this.isInstancedBufferGeometry=!0,this.type="InstancedBufferGeometry",this.instanceCount=1/0}copy(t){return super.copy(t),this.instanceCount=t.instanceCount,this}toJSON(){let t=super.toJSON();return t.instanceCount=this.instanceCount,t.isInstancedBufferGeometry=!0,t}},Hn=class extends pa{constructor(t,e,i=1){super(t,e),this.isInstancedInterleavedBuffer=!0,this.meshPerAttribute=i}copy(t){return super.copy(t),this.meshPerAttribute=t.meshPerAttribute,this}clone(t){let e=super.clone(t);return e.meshPerAttribute=this.meshPerAttribute,e}toJSON(t){let e=super.toJSON(t);return e.isInstancedInterleavedBuffer=!0,e.meshPerAttribute=this.meshPerAttribute,e}};var fs=-90,ds=1,ws=class extends an{constructor(t,e,i){super(),this.type="CubeCamera",this.renderTarget=i,this.coordinateSystem=null,this.activeMipmapLevel=0;let n=new ni(fs,ds,t,e);n.layers=this.layers,this.add(n);let r=new ni(fs,ds,t,e);r.layers=this.layers,this.add(r);let a=new ni(fs,ds,t,e);a.layers=this.layers,this.add(a);let o=new ni(fs,ds,t,e);o.layers=this.layers,this.add(o);let l=new ni(fs,ds,t,e);l.layers=this.layers,this.add(l);let c=new ni(fs,ds,t,e);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let t=this.coordinateSystem,e=this.children.concat(),[i,n,r,a,o,l]=e;for(let c of e)this.remove(c);if(t===vi)i.up.set(0,1,0),i.lookAt(1,0,0),n.up.set(0,1,0),n.lookAt(-1,0,0),r.up.set(0,0,-1),r.lookAt(0,1,0),a.up.set(0,0,1),a.lookAt(0,-1,0),o.up.set(0,1,0),o.lookAt(0,0,1),l.up.set(0,1,0),l.lookAt(0,0,-1);else if(t===Xs)i.up.set(0,-1,0),i.lookAt(-1,0,0),n.up.set(0,-1,0),n.lookAt(1,0,0),r.up.set(0,0,1),r.lookAt(0,1,0),a.up.set(0,0,-1),a.lookAt(0,-1,0),o.up.set(0,-1,0),o.lookAt(0,0,1),l.up.set(0,-1,0),l.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+t);for(let c of e)this.add(c),c.updateMatrixWorld()}update(t,e){this.parent===null&&this.updateMatrixWorld();let{renderTarget:i,activeMipmapLevel:n}=this;this.coordinateSystem!==t.coordinateSystem&&(this.coordinateSystem=t.coordinateSystem,this.updateCoordinateSystem());let[r,a,o,l,c,h]=this.children,u=t.getRenderTarget(),f=t.getActiveCubeFace(),m=t.getActiveMipmapLevel(),g=t.xr.enabled;t.xr.enabled=!1;let x=i.texture.mipmapsAutoUpdate;i.texture.mipmapsAutoUpdate=!1;let d=!1;t.isWebGLRenderer===!0?d=t.state.buffers.depth.getReversed():d=t.reversedDepthBuffer,t.setRenderTarget(i,0,n),d&&t.autoClear===!1&&t.clearDepth(),t.render(e,r),t.setRenderTarget(i,1,n),d&&t.autoClear===!1&&t.clearDepth(),t.render(e,a),t.setRenderTarget(i,2,n),d&&t.autoClear===!1&&t.clearDepth(),t.render(e,o),t.setRenderTarget(i,3,n),d&&t.autoClear===!1&&t.clearDepth(),t.render(e,l),t.setRenderTarget(i,4,n),d&&t.autoClear===!1&&t.clearDepth(),t.render(e,c),i.texture.mipmapsAutoUpdate=x,t.setRenderTarget(i,5,n),d&&t.autoClear===!1&&t.clearDepth(),t.render(e,h),t.setRenderTarget(u,f,m),t.xr.enabled=g,i.texture.needsPMREMUpdate=!0}},Pa=class extends ni{constructor(t=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=t,this.perCameraFrustumCulled=!1}};var ic="\\[\\]\\.:\\/",Ed=new RegExp("["+ic+"]","g"),nc="[^"+ic+"]",Td="[^"+ic.replace("\\.","")+"]",Rd=/((?:WC+[\/:])*)/.source.replace("WC",nc),Cd=/(WCOD+)?/.source.replace("WCOD",Td),Id=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",nc),Pd=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",nc),Ld=new RegExp("^"+Rd+Cd+Id+Pd+"$"),Nd=["material","materials","bones","map"],jr=["__proto__","constructor","prototype"],El=class{constructor(t,e,i){let n=i||Pe.parseTrackName(e);this._targetGroup=t,this._bindings=t.subscribe_(e,n)}getValue(t,e){this.bind();let i=this._targetGroup.nCachedObjects_,n=this._bindings[i];n!==void 0&&n.getValue(t,e)}setValue(t,e){let i=this._bindings;for(let n=this._targetGroup.nCachedObjects_,r=i.length;n!==r;++n)i[n].setValue(t,e)}bind(){let t=this._bindings;for(let e=this._targetGroup.nCachedObjects_,i=t.length;e!==i;++e)t[e].bind()}unbind(){let t=this._bindings;for(let e=this._targetGroup.nCachedObjects_,i=t.length;e!==i;++e)t[e].unbind()}},Pe=class s{constructor(t,e,i){this.path=e,this.parsedPath=i||s.parseTrackName(e),this.node=s.findNode(t,this.parsedPath.nodeName),this.rootNode=t,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(t,e,i){return t&&t.isAnimationObjectGroup?new s.Composite(t,e,i):new s(t,e,i)}static sanitizeNodeName(t){return t.replace(/\s/g,"_").replace(Ed,"")}static parseTrackName(t){let e=Ld.exec(t);if(e===null)throw new Error("THREE.PropertyBinding: Cannot parse trackName: "+t);let i={nodeName:e[2],objectName:e[3],objectIndex:e[4],propertyName:e[5],propertyIndex:e[6]},n=i.nodeName&&i.nodeName.lastIndexOf(".");if(n!==void 0&&n!==-1){let r=i.nodeName.substring(n+1);Nd.indexOf(r)!==-1&&(i.nodeName=i.nodeName.substring(0,n),i.objectName=r)}if(i.propertyName===null||i.propertyName.length===0)throw new Error("THREE.PropertyBinding: can not parse propertyName from trackName: "+t);return i}static findNode(t,e){if(e===void 0||e===""||e==="."||e===-1||e===t.name||e===t.uuid)return t;if(t.skeleton){let i=t.skeleton.getBoneByName(e);if(i!==void 0)return i}if(t.children){let i=function(r){for(let a=0;a<r.length;a++){let o=r[a];if(o.name===e||o.uuid===e)return o;let l=i(o.children);if(l)return l}return null},n=i(t.children);if(n)return n}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(t,e){t[e]=this.targetObject[this.propertyName]}_getValue_array(t,e){let i=this.resolvedProperty;for(let n=0,r=i.length;n!==r;++n)t[e++]=i[n]}_getValue_arrayElement(t,e){t[e]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(t,e){this.resolvedProperty.toArray(t,e)}_setValue_direct(t,e){this.targetObject[this.propertyName]=t[e]}_setValue_direct_setNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(t,e){let i=this.resolvedProperty;for(let n=0,r=i.length;n!==r;++n)i[n]=t[e++]}_setValue_array_setNeedsUpdate(t,e){let i=this.resolvedProperty;for(let n=0,r=i.length;n!==r;++n)i[n]=t[e++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(t,e){let i=this.resolvedProperty;for(let n=0,r=i.length;n!==r;++n)i[n]=t[e++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(t,e){this.resolvedProperty[this.propertyIndex]=t[e]}_setValue_arrayElement_setNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(t,e){this.resolvedProperty.fromArray(t,e)}_setValue_fromArray_setNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(t,e){this.bind(),this.getValue(t,e)}_setValue_unbound(t,e){this.bind(),this.setValue(t,e)}bind(){let t=this.node,e=this.parsedPath,i=e.objectName,n=e.propertyName,r=e.propertyIndex;if(t||(t=s.findNode(this.rootNode,e.nodeName),this.node=t),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!t){Xt("PropertyBinding: No target node found for track: "+this.path+".");return}if(jr.includes(i)||jr.includes(e.objectIndex)||jr.includes(n)||jr.includes(r)){Wt("PropertyBinding: Can not bind to unsafe property for track: "+this.path+".");return}if(i){let c=e.objectIndex;switch(i){case"materials":if(!t.material){Wt("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!t.material.materials){Wt("PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}t=t.material.materials;break;case"bones":if(!t.skeleton){Wt("PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}t=t.skeleton.bones;for(let h=0;h<t.length;h++)if(t[h].name===c){c=h;break}break;case"map":if("map"in t){t=t.map;break}if(!t.material){Wt("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!t.material.map){Wt("PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}t=t.material.map;break;default:if(t[i]===void 0){Wt("PropertyBinding: Can not bind to objectName of node undefined.",this);return}t=t[i]}if(c!==void 0){if(t[c]===void 0){Wt("PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,t);return}t=t[c]}}let a=t[n];if(a===void 0){let c=e.nodeName;Wt("PropertyBinding: Trying to update property for track: "+c+"."+n+" but it wasn't found.",t);return}let o=this.Versioning.None;this.targetObject=t,t.isMaterial===!0?o=this.Versioning.NeedsUpdate:t.isObject3D===!0&&(o=this.Versioning.MatrixWorldNeedsUpdate);let l=this.BindingType.Direct;if(r!==void 0){if(n==="morphTargetInfluences"){if(!t.geometry){Wt("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!t.geometry.morphAttributes){Wt("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}t.morphTargetDictionary[r]!==void 0&&(r=t.morphTargetDictionary[r])}if(a[r]===void 0){Wt("PropertyBinding: Trying to update property index for track: "+this.path+" but it wasn't found.",t);return}l=this.BindingType.ArrayElement,this.resolvedProperty=a,this.propertyIndex=r}else a.fromArray!==void 0&&a.toArray!==void 0?(l=this.BindingType.HasFromToArray,this.resolvedProperty=a):Array.isArray(a)?(l=this.BindingType.EntireArray,this.resolvedProperty=a):this.propertyName=n;this.getValue=this.GetterByBindingType[l],this.setValue=this.SetterByBindingTypeAndVersioning[l][o]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};Pe.Composite=El;Pe.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};Pe.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};Pe.prototype.GetterByBindingType=[Pe.prototype._getValue_direct,Pe.prototype._getValue_array,Pe.prototype._getValue_arrayElement,Pe.prototype._getValue_toArray];Pe.prototype.SetterByBindingTypeAndVersioning=[[Pe.prototype._setValue_direct,Pe.prototype._setValue_direct_setNeedsUpdate,Pe.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[Pe.prototype._setValue_array,Pe.prototype._setValue_array_setNeedsUpdate,Pe.prototype._setValue_array_setMatrixWorldNeedsUpdate],[Pe.prototype._setValue_arrayElement,Pe.prototype._setValue_arrayElement_setNeedsUpdate,Pe.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[Pe.prototype._setValue_fromArray,Pe.prototype._setValue_fromArray_setNeedsUpdate,Pe.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var Jx=new Float32Array(1);var cc=class cc{constructor(t,e,i,n){this.elements=[1,0,0,1],t!==void 0&&this.set(t,e,i,n)}identity(){return this.set(1,0,0,1),this}fromArray(t,e=0){for(let i=0;i<4;i++)this.elements[i]=t[i+e];return this}set(t,e,i,n){let r=this.elements;return r[0]=t,r[2]=e,r[1]=i,r[3]=n,this}};cc.prototype.isMatrix2=!0;var Tl=cc;function sc(s,t,e,i){let n=Dd(i);switch(e){case Yl:return s*t;case Kl:return s*t/n.components*n.byteLength;case Oa:return s*t/n.components*n.byteLength;case wn:return s*t*2/n.components*n.byteLength;case Ba:return s*t*2/n.components*n.byteLength;case Zl:return s*t*3/n.components*n.byteLength;case gi:return s*t*4/n.components*n.byteLength;case ka:return s*t*4/n.components*n.byteLength;case cr:case hr:return Math.floor((s+3)/4)*Math.floor((t+3)/4)*8;case ur:case fr:return Math.floor((s+3)/4)*Math.floor((t+3)/4)*16;case Ga:case Va:return Math.max(s,16)*Math.max(t,8)/4;case za:case Ha:return Math.max(s,8)*Math.max(t,8)/2;case Wa:case qa:case Ya:case Za:return Math.floor((s+3)/4)*Math.floor((t+3)/4)*8;case Xa:case dr:case Ka:return Math.floor((s+3)/4)*Math.floor((t+3)/4)*16;case Ja:return Math.floor((s+3)/4)*Math.floor((t+3)/4)*16;case $a:return Math.floor((s+4)/5)*Math.floor((t+3)/4)*16;case ja:return Math.floor((s+4)/5)*Math.floor((t+4)/5)*16;case Qa:return Math.floor((s+5)/6)*Math.floor((t+4)/5)*16;case to:return Math.floor((s+5)/6)*Math.floor((t+5)/6)*16;case eo:return Math.floor((s+7)/8)*Math.floor((t+4)/5)*16;case io:return Math.floor((s+7)/8)*Math.floor((t+5)/6)*16;case no:return Math.floor((s+7)/8)*Math.floor((t+7)/8)*16;case so:return Math.floor((s+9)/10)*Math.floor((t+4)/5)*16;case ro:return Math.floor((s+9)/10)*Math.floor((t+5)/6)*16;case ao:return Math.floor((s+9)/10)*Math.floor((t+7)/8)*16;case oo:return Math.floor((s+9)/10)*Math.floor((t+9)/10)*16;case lo:return Math.floor((s+11)/12)*Math.floor((t+9)/10)*16;case co:return Math.floor((s+11)/12)*Math.floor((t+11)/12)*16;case ho:case uo:case fo:return Math.ceil(s/4)*Math.ceil(t/4)*16;case po:case mo:return Math.ceil(s/4)*Math.ceil(t/4)*8;case pr:case go:return Math.ceil(s/4)*Math.ceil(t/4)*16}throw new Error(`Unable to determine texture byte length for ${e} format.`)}function Dd(s){switch(s){case pi:case Vl:return{byteLength:1,components:1};case Rs:case Wl:case Di:return{byteLength:2,components:1};case Ua:case Fa:return{byteLength:2,components:4};case mi:case Da:case Si:return{byteLength:4,components:1};case ql:case Xl:return{byteLength:4,components:3}}throw new Error(`THREE.TextureUtils: Unknown texture type ${s}.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"188"}}));typeof window<"u"&&(window.__THREE__?Xt("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="188");function Nu(){let s=null,t=!1,e=null,i=null;function n(r,a){i=s.requestAnimationFrame(n),e(r,a)}return{start:function(){t!==!0&&e!==null&&s!==null&&(i=s.requestAnimationFrame(n),t=!0)},stop:function(){s!==null&&s.cancelAnimationFrame(i),t=!1},setAnimationLoop:function(r){e=r},setContext:function(r){s=r}}}function Fd(s){let t=new WeakMap;function e(l,c){let h=l.array,u=l.usage,f=h.byteLength,m=s.createBuffer();s.bindBuffer(c,m),s.bufferData(c,h,u),l.onUploadCallback();let g;if(h instanceof Float32Array)g=s.FLOAT;else if(typeof Float16Array<"u"&&h instanceof Float16Array)g=s.HALF_FLOAT;else if(h instanceof Uint16Array)g=s.UNSIGNED_SHORT;else if(h instanceof Int16Array)g=s.SHORT;else if(h instanceof Uint32Array)g=s.UNSIGNED_INT;else if(h instanceof Int32Array)g=s.INT;else if(h instanceof Int8Array)g=s.BYTE;else if(h instanceof Uint8Array)g=s.UNSIGNED_BYTE;else if(h instanceof Uint8ClampedArray)g=s.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+h);return{buffer:m,type:g,bytesPerElement:h.BYTES_PER_ELEMENT,version:l.version,size:f}}function i(l,c,h){let u=c.array,f=c.updateRanges;if(s.bindBuffer(h,l),f.length===0)s.bufferSubData(h,0,u);else{f.sort(n);let m=0;for(let g=1;g<f.length;g++){let x=f[m],d=f[g];d.start<=x.start+x.count+1?x.count=Math.max(x.count,d.start+d.count-x.start):(++m,f[m]=d)}f.length=m+1;for(let g=0,x=f.length;g<x;g++){let d=f[g];s.bufferSubData(h,d.start*u.BYTES_PER_ELEMENT,u,d.start,d.count)}c.clearUpdateRanges()}c.onUploadCallback()}function n(l,c){return l.start-c.start}function r(l){return l.isInterleavedBufferAttribute&&(l=l.data),t.get(l)}function a(l){l.isInterleavedBufferAttribute&&(l=l.data);let c=t.get(l);c&&(s.deleteBuffer(c.buffer),t.delete(l))}function o(l,c){if(l.isInterleavedBufferAttribute&&(l=l.data),l.isGLBufferAttribute){let u=t.get(l);(!u||u.version<l.version)&&t.set(l,{buffer:l.buffer,type:l.type,bytesPerElement:l.elementSize,version:l.version});return}let h=t.get(l);if(h===void 0)t.set(l,e(l,c));else if(h.version<l.version){if(h.size!==l.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");i(h.buffer,l,c),h.version=l.version}}return{get:r,remove:a,update:o}}var Od=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,Bd=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,kd=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,zd=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,Gd=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,Hd=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,Vd=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	#if defined( STANDARD )
		reflectedLight.indirectDiffuse *= computeMultiBounceOcclusion( ambientOcclusion, material.diffuseContribution );
	#else
		reflectedLight.indirectDiffuse *= ambientOcclusion;
	#endif
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= computeSpecularOcclusion( saturate( dot( geometryClearcoatNormal, geometryViewDir ) ), ambientOcclusion, material.clearcoatRoughness );
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		float specularOcclusion = computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
		reflectedLight.indirectSpecular *= computeMultiBounceOcclusion( specularOcclusion, material.specularColorBlended );
	#endif
#endif`,Wd=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,qd=`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec4 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 );
	}
#endif`,Xd=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,Yd=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,Zd=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,Kd=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,Jd=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,$d=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,jd=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,Qd=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,tp=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,ep=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,ip=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,np=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,sp=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,rp=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR_ALPHA
	vColor *= color;
#elif defined( USE_COLOR )
	vColor.rgb *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.rgb *= instanceColor.rgb;
#endif
#ifdef USE_BATCHING_COLOR
	vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );
#endif`,ap=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
#define inverseTransformDirection transformDirectionByInverseViewMatrix
vec3 transformNormalByInverseViewMatrix( in vec3 normal, in mat4 viewMatrix ) {
	return normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
}
vec3 transformDirectionByInverseViewMatrix( in vec3 dir, in mat4 viewMatrix ) {
	return normalize( ( vec4( dir, 0.0 ) * viewMatrix ).xyz );
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,op=`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
#endif`,lp=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,cp=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,hp=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,up=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,fp="gl_FragColor = linearToOutputTexel( gl_FragColor );",dp=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,pp=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );
		#ifdef ENVMAP_BLENDING_MULTIPLY
			outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_MIX )
			outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_ADD )
			outgoingLight += envColor.xyz * specularStrength * reflectivity;
		#endif
	#endif
#endif`,mp=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	uniform samplerCube envMap;
	#ifdef ENVMAP_TYPE_PMREM
		float roughnessToMip( const in float roughness ) {
			float r = clamp( roughness, 0.0, 1.0 );
			return ENVMAP_MAX_LOD * r * ( 2.0 - r );
		}
	#endif
#endif`,gp=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,xp=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,_p=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,vp=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,yp=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,Mp=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,Sp=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,bp=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( textureLod( gradientMap, coord, 0.0 ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,wp=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,Ap=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,Ep=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,Tp=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_SUN_LIGHTS > 0
	struct SunLight {
		vec3 direction;
		vec3 color;
	};
	uniform SunLight sunLights[ NUM_SUN_LIGHTS ];
	void getSunLightInfo( const in SunLight sunLight, out IncidentLight light ) {
		light.color = sunLight.color;
		light.direction = sunLight.direction;
		light.visible = true;
	}
#endif
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
	vec3 getHemisphereLightRadiance( const in HemisphereLight hemiLight, const in vec3 radianceVec, const in float roughness ) {
		float alpha = pow2( roughness );
		float t = 2.0 * alpha / ( 1.0 + alpha );
		float dotRL = dot( radianceVec, hemiLight.direction );
		float pixelHalfWidth = 0.5 * length( vec2( dFdx( dotRL ), dFdy( dotRL ) ) );
		float lobeWidth2 = pow2( t ) * ( 1.0 - pow2( dotRL ) );
		float upper = sqrt( pow2( dotRL + pixelHalfWidth ) + lobeWidth2 );
		float lower = sqrt( pow2( dotRL - pixelHalfWidth ) + lobeWidth2 );
		float hemiSpecularWeight = saturate( dotRL / max( upper + lower, 2e-4 ) + 0.5 );
		return mix( hemiLight.groundColor, hemiLight.skyColor, hemiSpecularWeight ) * RECIPROCAL_PI;
	}
#endif
vec3 getIndirectLightRadiance( const in vec3 lookupVec, const in vec3 lookupNormal, const in float roughness ) {
	vec3 radiance = getAmbientLightIrradiance( ambientLightColor ) * RECIPROCAL_PI;
	#if ( NUM_HEMI_LIGHTS > 0 )
		vec3 radianceVec = normalize( mix( lookupVec, lookupNormal, pow4( roughness ) ) );
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			radiance += getHemisphereLightRadiance( hemisphereLights[ i ], radianceVec, roughness );
		}
		#pragma unroll_loop_end
	#endif
	return radiance;
}
#include <lightprobes_pars_fragment>`,Rp=`#ifdef USE_ANISOTROPY
	vec3 getAnisotropyBentNormal( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
		vec3 bentNormal = cross( bitangent, viewDir );
		bentNormal = normalize( cross( bentNormal, bitangent ) );
		return normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
	}
#endif
#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );
			reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_RETROREFLECTION
		vec3 getIBLRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 retroVec = normalize( mix( viewDir, normal, pow4( roughness ) ) );
				retroVec = transformDirectionByInverseViewMatrix( retroVec, viewMatrix );
				vec4 envMapColor = textureLod( envMap, envMapRotation * retroVec, roughnessToMip( roughness ) );
				return envMapColor.rgb * envMapIntensity;
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_PMREM
				return getIBLRadiance( viewDir, getAnisotropyBentNormal( viewDir, normal, roughness, bitangent, anisotropy ), roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
		#ifdef USE_RETROREFLECTION
			vec3 getIBLAnisotropyRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
				#ifdef ENVMAP_TYPE_PMREM
					return getIBLRetroRadiance( viewDir, getAnisotropyBentNormal( viewDir, normal, roughness, bitangent, anisotropy ), roughness );
				#else
					return vec3( 0.0 );
				#endif
			}
		#endif
	#endif
#endif`,Cp=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,Ip=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,Pp=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,Lp=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,Np=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
material.metalness = metalnessFactor;
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.045 );
material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef USE_DIFFUSE_ROUGHNESS
	float diffuseRoughnessFactor = diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		diffuseRoughnessFactor *= texture2D( diffuseRoughnessMap, vDiffuseRoughnessMapUv ).r;
	#endif
	material.diffuseRoughness = saturate( diffuseRoughnessFactor );
#endif
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor;
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = vec3( 0.04 );
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.045 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_RETROREFLECTION
	material.retroreflectivity = retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,Dp=`uniform sampler2D dfgLUT;
struct PhysicalMaterial {
	vec3 diffuseColor;
	vec3 diffuseContribution;
	vec3 specularColor;
	vec3 specularColorBlended;
	float roughness;
	float metalness;
	float specularF90;
	float dispersion;
	vec2 dfg;
	vec3 multiScatteringCompensation;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float diffuseRoughness;
	#endif
	#ifdef USE_RETROREFLECTION
		float retroreflectivity;
	#endif
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0Dielectric;
		vec3 iridescenceF0Metallic;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
#ifdef USE_DIFFUSE_ROUGHNESS
	const float EON_EPSILON = 1e-7;
	float FON_DirectionalAlbedo( const in float mu, const in float roughness, const in float A ) {
		float muComp = 1.0 - mu;
		float gOverPi = muComp * ( 0.0571085289 + muComp * ( 0.491881867 + muComp * ( - 0.332181442 + muComp * 0.0714429953 ) ) );
		return A * ( 1.0 + roughness * gOverPi );
	}
	vec3 BRDF_EON( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 diffuseColor, const in float roughness ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return BRDF_Lambert( rho );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float s = dot( lightDir, viewDir ) - dotNL * dotNV;
		float sOverT = ( s > 0.0 ) ? s / max( max( dotNL, dotNV ), EON_EPSILON ) : s;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		vec3 singleScatter = rho * RECIPROCAL_PI * A * ( 1.0 + roughness * sOverT );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		float albedoV = FON_DirectionalAlbedo( dotNV, roughness, A );
		float albedoL = FON_DirectionalAlbedo( dotNL, roughness, A );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		vec3 multiScatter = rhoMultiScatter * RECIPROCAL_PI
			* max( EON_EPSILON, 1.0 - albedoV )
			* max( EON_EPSILON, 1.0 - albedoL )
			/ max( EON_EPSILON, 1.0 - averageAlbedo );
		return singleScatter + multiScatter;
	}
	vec3 EON_DirectionalAlbedo( const in vec3 diffuseColor, const in float roughness, const in float dotNV ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return rho;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		float directionalAlbedo = FON_DirectionalAlbedo( dotNV, roughness, A );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		return rho * directionalAlbedo + rhoMultiScatter * ( 1.0 - directionalAlbedo );
	}
#endif
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		return 0.5 / max( gv + gl, EPSILON );
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = max( material.clearcoatRoughness, 0.045 );
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColorBlended;
	float f90 = material.specularF90;
	float roughness = max( material.roughness, 0.045 );
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float alphaT = max( material.alphaT, alpha );
		float V = V_GGX_SmithCorrelated_Anisotropic( alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transpose( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float rInv = 1.0 / ( roughness + 0.1 );
	float a = -1.9362 + 1.0678 * roughness + 0.4573 * r2 - 0.8469 * rInv;
	float b = -0.6014 + 0.5538 * roughness - 0.4670 * r2 - 0.1255 * rInv;
	float DG = exp( a * dotNV + b );
	return saturate( DG );
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 fab = textureLod( dfgLUT, vec2( roughness, dotNV ), 0.0 ).rg;
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec2 fab, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec2 fab, const in vec3 specularColor, const in float specularF90, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = textureLod( ltc_1, uv, 0.0 );
		vec4 t2 = textureLod( ltc_2, uv, 0.0 );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColorBlended * t2.x + ( material.specularF90 - material.specularColorBlended ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseContribution * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
		#ifdef USE_CLEARCOAT
			vec3 Ncc = geometryClearcoatNormal;
			vec2 uvClearcoat = LTC_Uv( Ncc, viewDir, material.clearcoatRoughness );
			vec4 t1Clearcoat = textureLod( ltc_1, uvClearcoat, 0.0 );
			vec4 t2Clearcoat = textureLod( ltc_2, uvClearcoat, 0.0 );
			mat3 mInvClearcoat = mat3(
				vec3( t1Clearcoat.x, 0, t1Clearcoat.y ),
				vec3(             0, 1,             0 ),
				vec3( t1Clearcoat.z, 0, t1Clearcoat.w )
			);
			vec3 fresnelClearcoat = material.clearcoatF0 * t2Clearcoat.x + ( material.clearcoatF90 - material.clearcoatF0 ) * t2Clearcoat.y;
			clearcoatSpecularDirect += lightColor * fresnelClearcoat * LTC_Evaluate( Ncc, viewDir, position, mInvClearcoat, rectCoords );
		#endif
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
 
 		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
 
 		float sheenAlbedoV = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
 		float sheenAlbedoL = IBLSheenBRDF( geometryNormal, directLight.direction, material.sheenRoughness );
 
 		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * max( sheenAlbedoV, sheenAlbedoL );
 
 		irradiance *= sheenEnergyComp;
 
 	#endif
	vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	#ifdef USE_RETROREFLECTION
		vec3 retroViewDir = reflect( - geometryViewDir, geometryNormal );
		vec3 retroSpecularBRDF = BRDF_GGX( directLight.direction, retroViewDir, geometryNormal, material );
		specularBRDF = mix( specularBRDF, retroSpecularBRDF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;
	vec3 halfDir = normalize( directLight.direction + geometryViewDir );
	float dotVH = saturate( dot( geometryViewDir, halfDir ) );
	vec3 F = F_Schlick( material.specularColor, material.specularF90, dotVH );
	#ifdef USE_RETROREFLECTION
		vec3 retroHalfDir = normalize( directLight.direction + retroViewDir );
		float dotRetroVH = saturate( dot( retroViewDir, retroHalfDir ) );
		vec3 retroF = F_Schlick( material.specularColor, material.specularF90, dotRetroVH );
		F = mix( F, retroF, saturate( material.retroreflectivity ) );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		vec3 diffuseBRDF = BRDF_EON( directLight.direction, geometryViewDir, geometryNormal, material.diffuseColor, material.diffuseRoughness ) * ( 1.0 - material.metalness );
	#else
		vec3 diffuseBRDF = BRDF_Lambert( material.diffuseContribution );
	#endif
	reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScattering, multiScattering );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScattering, multiScattering );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuseAlbedo = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness );
		vec3 diffuse = irradiance * RECIPROCAL_PI * diffuseAlbedo * ( 1.0 - singleScattering - multiScattering );
	#else
		vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - singleScattering - multiScattering );
	#endif
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		sheenSpecularIndirect += irradiance * material.sheenColor * sheenAlbedo * RECIPROCAL_PI;
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		diffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectDiffuse += diffuse;
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	vec3 singleScatteringDielectric = vec3( 0.0 );
	vec3 multiScatteringDielectric = vec3( 0.0 );
	vec3 singleScatteringMetallic = vec3( 0.0 );
	vec3 multiScatteringMetallic = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscatteringIridescence( material.dfg, material.diffuseColor, material.specularF90, material.iridescence, material.iridescenceF0Metallic, singleScatteringMetallic, multiScatteringMetallic );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );
	#endif
	vec3 singleScattering = mix( singleScatteringDielectric, singleScatteringMetallic, material.metalness );
	vec3 multiScattering = mix( multiScatteringDielectric, multiScatteringMetallic, material.metalness );
	vec3 indirectSpecular = radiance * ( singleScattering + multiScattering );
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		indirectSpecular *= sheenEnergyComp;
	#endif
	reflectedLight.indirectSpecular += indirectSpecular;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}
vec3 computeMultiBounceOcclusion( const in float visibility, const in vec3 albedo ) {
	vec3 a = 2.0404 * albedo - 0.3324;
	vec3 b = - 4.7951 * albedo + 0.6417;
	vec3 c = 2.7552 * albedo + 0.6903;
	return max( vec3( visibility ), ( ( visibility * a + b ) * visibility + c ) * visibility );
}`,Up=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		vec3 iridescenceFresnelDielectric = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		vec3 iridescenceFresnelMetallic = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.diffuseColor );
		material.iridescenceFresnel = mix( iridescenceFresnelDielectric, iridescenceFresnelMetallic, material.metalness );
		material.iridescenceF0Dielectric = Schlick_to_F0( iridescenceFresnelDielectric, 1.0, dotNVi );
		material.iridescenceF0Metallic = Schlick_to_F0( iridescenceFresnelMetallic, 1.0, dotNVi );
	}
#endif
#ifdef STANDARD
	float dotNVms = saturate( dot( geometryNormal, geometryViewDir ) );
	material.dfg = textureLod( dfgLUT, vec2( material.roughness, dotNVms ), 0.0 ).rg;
	#if ( NUM_SUN_LIGHTS > 0 || NUM_DIR_LIGHTS > 0 || NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0 )
		float EssMs = material.dfg.x + material.dfg.y;
		material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / EssMs - 1.0 );
	#endif
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )
	SunLight sunLight;
	#if defined( USE_SHADOWMAP ) && NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHTS; i ++ ) {
		sunLight = sunLights[ i ];
		getSunLightInfo( sunLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SUN_LIGHT_SHADOWS )
		sunLightShadow = sunLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_LIGHT_PROBE_GRIDS > 0
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		int probeGrid = - 1;
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( isInsideLightProbeGrid( probeWorldPos, probeWorldNormal, probesMin[ i ], probesMax[ i ], probesResolution[ i ] ) ) probeGrid = UNROLLED_LOOP_INDEX;
		}
		#pragma unroll_loop_end
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( probeGrid == UNROLLED_LOOP_INDEX ) irradiance += getLightProbeGridIrradiance( probesSH[ i ], probesMin[ i ], probesMax[ i ], probesResolution[ i ], probeWorldPos, probeWorldNormal ) * probesIntensity[ i ];
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 radianceNormal = getAnisotropyBentNormal( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 radianceNormal = geometryNormal;
	#endif
	vec3 radiance = getIndirectLightRadiance( reflect( - geometryViewDir, radianceNormal ), radianceNormal, material.roughness );
	#ifdef USE_RETROREFLECTION
		radiance = mix( radiance, getIndirectLightRadiance( geometryViewDir, radianceNormal, material.roughness ), saturate( material.retroreflectivity ) );
	#endif
	vec3 clearcoatRadiance = vec3( 0.0 );
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIndirectLightRadiance( reflect( - geometryViewDir, geometryClearcoatNormal ), geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,Fp=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
		#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
			irradiance += getIBLIrradiance( geometryNormal );
		#endif
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 iblRadiance = getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_RETROREFLECTION
		#ifdef USE_ANISOTROPY
			vec3 retroIBLRadiance = getIBLAnisotropyRetroRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
		#else
			vec3 retroIBLRadiance = getIBLRetroRadiance( geometryViewDir, geometryNormal, material.roughness );
		#endif
		iblRadiance = mix( iblRadiance, retroIBLRadiance, saturate( material.retroreflectivity ) );
	#endif
	radiance += iblRadiance;
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,Op=`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,Bp=`#if NUM_LIGHT_PROBE_GRIDS > 0
uniform highp sampler3D probesSH[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMin[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMax[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesResolution[ NUM_LIGHT_PROBE_GRIDS ];
uniform float probesIntensity[ NUM_LIGHT_PROBE_GRIDS ];
bool isInsideLightProbeGrid( vec3 worldPos, vec3 worldNormal, vec3 probesMin, vec3 probesMax, vec3 probesResolution ) {
	vec3 spacing = ( probesMax - probesMin ) / probesResolution;
	vec3 samplePos = worldPos + worldNormal * spacing * 0.5 * step( 1.5, probesResolution );
	vec3 margin = spacing * 0.01;
	return all( greaterThanEqual( samplePos, probesMin - margin ) ) && all( lessThanEqual( samplePos, probesMax + margin ) );
}
vec3 getLightProbeGridIrradiance( highp sampler3D probesSH, vec3 probesMin, vec3 probesMax, vec3 probesResolution, vec3 worldPos, vec3 worldNormal ) {
	vec3 res = probesResolution;
	vec3 gridRange = probesMax - probesMin;
	vec3 probeSpacing = gridRange / res;
	vec3 samplePos = worldPos + worldNormal * probeSpacing * 0.5;
	vec3 uvw = clamp( ( samplePos - probesMin ) / gridRange, 0.5 / res, 1.0 - 0.5 / res );
	float nz          = res.z;
	float paddedSlices = nz + 2.0;
	float atlasDepth  = 7.0 * paddedSlices;
	float uvZBase     = uvw.z * nz + 1.0;
	vec4 s0 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase                       ) / atlasDepth ), 0.0 );
	vec4 s1 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase +       paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s2 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 2.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s3 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 3.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s4 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 4.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s5 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 5.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec4 s6 = textureLod( probesSH, vec3( uvw.xy, ( uvZBase + 6.0 * paddedSlices   ) / atlasDepth ), 0.0 );
	vec3 c0 = s0.xyz;
	vec3 c1 = vec3( s0.w, s1.xy );
	vec3 c2 = vec3( s1.zw, s2.x );
	vec3 c3 = s2.yzw;
	vec3 c4 = s3.xyz;
	vec3 c5 = vec3( s3.w, s4.xy );
	vec3 c6 = vec3( s4.zw, s5.x );
	vec3 c7 = s5.yzw;
	vec3 c8 = s6.xyz;
	float x = worldNormal.x, y = worldNormal.y, z = worldNormal.z;
	vec3 result = c0 * 0.886227;
	result += c1 * 2.0 * 0.511664 * y;
	result += c2 * 2.0 * 0.511664 * z;
	result += c3 * 2.0 * 0.511664 * x;
	result += c4 * 2.0 * 0.429043 * x * y;
	result += c5 * 2.0 * 0.429043 * y * z;
	result += c6 * ( 0.743125 * z * z - 0.247708 );
	result += c7 * 2.0 * 0.429043 * x * z;
	result += c8 * 0.429043 * ( x * x - y * y );
	return max( result, vec3( 0.0 ) );
}
#endif`,kp=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,zp=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Gp=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Hp=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,Vp=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,Wp=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,qp=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,Xp=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,Yp=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,Zp=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,Kp=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,Jp=`#if defined( USE_MORPHCOLORS )
	#if defined( USE_COLOR_ALPHA )
		vColor *= morphTargetBaseInfluence;
	#elif defined( USE_COLOR )
		vColor.rgb *= morphTargetBaseInfluence;
	#endif
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor.rgb += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,$p=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,jp=`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,Qp=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,tm=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#ifdef DOUBLE_SIDED
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#ifdef DOUBLE_SIDED
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,em=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#if defined( USE_PACKED_NORMALMAP )
		mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
	#endif
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,im=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,nm=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,sm=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,rm=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,am=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,om=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,lm=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,cm=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,hm=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,um=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	#ifdef USE_REVERSED_DEPTH_BUFFER
	
		return depth * ( far - near ) - far;
	#else
		return depth * ( near - far ) - near;
	#endif
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	
	#ifdef USE_REVERSED_DEPTH_BUFFER
		return ( near * far ) / ( ( near - far ) * depth - near );
	#else
		return ( near * far ) / ( ( far - near ) * depth - far );
	#endif
}`,fm=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,dm=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,pm=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,mm=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,gm=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,xm=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,_m=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		#define SUN_LIGHT_CASCADES 2
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#else
			uniform sampler2D sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#endif
		uniform mat4 sunShadowMatrix[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		uniform vec4 sunShadowCascade[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
		struct SunLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SunLightShadow sunLightShadows[ NUM_SUN_LIGHT_SHADOWS ];
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#else
			uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#endif
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#else
			uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#endif
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform samplerCubeShadow pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#elif defined( SHADOWMAP_TYPE_BASIC )
			uniform samplerCube pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#endif
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float interleavedGradientNoise( vec2 position ) {
			return fract( 52.9829189 * fract( dot( position, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 vogelDiskSample( int sampleIndex, int samplesCount, float phi ) {
			const float goldenAngle = 2.399963229728653;
			float r = sqrt( ( float( sampleIndex ) + 0.5 ) / float( samplesCount ) );
			float theta = float( sampleIndex ) * goldenAngle + phi;
			return vec2( cos( theta ), sin( theta ) ) * r;
		}
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				vec2 radius = shadowRadius * texelSize;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
				) * 0.2;
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#elif defined( SHADOWMAP_TYPE_VSM )
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 distribution = textureLod( shadowMap, shadowCoord.xy, 0.0 ).rg;
				float mean = distribution.x;
				float variance = distribution.y * distribution.y;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					float hard_shadow = step( mean, shadowCoord.z );
				#else
					float hard_shadow = step( shadowCoord.z, mean );
				#endif
				
				if ( hard_shadow == 1.0 ) {
					shadow = 1.0;
				} else {
					variance = max( variance, 0.0000001 );
					float d = shadowCoord.z - mean;
					float p_max = variance / ( variance + d * d );
					p_max = clamp( ( p_max - 0.3 ) / 0.65, 0.0, 1.0 );
					shadow = max( hard_shadow, p_max );
				}
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#else
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				float depth = textureLod( shadowMap, shadowCoord.xy, 0.0 ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					shadow = step( depth, shadowCoord.z );
				#else
					shadow = step( shadowCoord.z, depth );
				#endif
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#endif
	#if NUM_SUN_LIGHT_SHADOWS > 0
		float getSunShadow(
			#if defined( SHADOWMAP_TYPE_PCF )
				sampler2DShadow shadowMap,
			#else
				sampler2D shadowMap,
			#endif
			SunLightShadow sunLightShadow,
			int shadowIndex
		) {
			vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * sunLightShadow.shadowNormalBias, 1.0 );
			float viewDepth = vSunShadowWorldPosition.w;
			int cascadeOffset = shadowIndex * SUN_LIGHT_CASCADES;
			float shadow = 1.0;
			for ( int i = SUN_LIGHT_CASCADES - 1; i >= 0; i -- ) {
				vec4 cascade = sunShadowCascade[ cascadeOffset + i ];
				if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {
					float cascadeShadow = getShadow(
						shadowMap,
						sunLightShadow.shadowMapSize,
						sunLightShadow.shadowIntensity,
						sunLightShadow.shadowBias,
						sunLightShadow.shadowRadius,
						sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition
					);
					shadow = mix( cascadeShadow, shadow, smoothstep( cascade.z, cascade.y, viewDepth ) );
				}
			}
			return shadow;
		}
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	#if defined( SHADOWMAP_TYPE_PCF )
	float getPointShadow( samplerCubeShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 bd3D = normalize( lightToPosition );
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float lightDistance = length( lightToPosition );
			float depthRange = shadowCameraFar - shadowCameraNear;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float depthA = - shadowCameraNear / depthRange - shadowBias;
				float depthB = shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#else
				float depthA = shadowCameraFar / depthRange + shadowBias;
				float depthB = - shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#endif
			float texelSize = shadowRadius / shadowMapSize.x;
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
			shadow = 0.0;
			for ( int i = 0; i < 5; i ++ ) {
				vec2 offset = vogelDiskSample( i, 5, phi );
				vec3 direction = bd3D + ( tangent * offset.x + bitangent * offset.y ) * texelSize;
				vec3 absDirection = abs( direction );
				float dp = depthA + depthB / max( max( absDirection.x, absDirection.y ), absDirection.z );
				shadow += texture( shadowMap, vec4( direction, dp ) );
			}
			shadow *= 0.2;
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#elif defined( SHADOWMAP_TYPE_BASIC )
	float getPointShadow( samplerCube shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			float depth = textureLod( shadowMap, bd3D, 0.0 ).r;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				depth = 1.0 - depth;
			#endif
			shadow = step( dp, depth );
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#endif
	#endif
#endif`,vm=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,ym=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	#ifdef HAS_NORMAL
		vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
	#else
		vec3 shadowWorldNormal = vec3( 0.0 );
	#endif
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_SUN_LIGHT_SHADOWS > 0
		vSunShadowWorldPosition = vec4( worldPosition.xyz, - mvPosition.z );
		vSunShadowWorldNormal = shadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,Mm=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHT_SHADOWS; i ++ ) {
		sunLight = sunLightShadows[ i ];
		shadow *= receiveShadow ? getSunShadow( sunShadowMap[ i ], sunLight, UNROLLED_LOOP_INDEX ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0 && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,Sm=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,bm=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,wm=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,Am=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,Em=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,Tm=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,Rm=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,Cm=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,Im=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseContribution, material.specularColorBlended, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,Pm=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,Lm=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,Nm=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	uniform mat3 diffuseRoughnessMapTransform;
	varying vec2 vDiffuseRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,Dm=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	vDiffuseRoughnessMapUv = ( diffuseRoughnessMapTransform * vec3( DIFFUSE_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,Um=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,Fm=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,Om=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Bm=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,km=`uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <envmap_common_pars_fragment>
#ifndef ENVMAP_TYPE_PMREM
vec3 cubeDirection( int axis, float side, vec2 uv ) {
	vec3 d = vec3( 2.0 * uv - 1.0, side );
	return axis == 0 ? d.zxy : axis == 1 ? d.yzx : d;
}
vec4 sampleBlurred( vec3 direction ) {
	vec3 a = abs( direction );
	int axis = a.x > a.z && a.x > a.y ? 0 : a.z > a.y ? 2 : 1;
	vec3 d = direction / max( max( a.x, a.y ), a.z );
	float side = d[ axis ];
	vec2 uv = 0.5 * ( axis == 0 ? d.yz : axis == 1 ? d.zx : d.xy ) + 0.5;
	float size = float( textureSize( envMap, 0 ).x );
	vec2 p = uv * size - 0.5;
	vec2 i = floor( p );
	vec2 f = p - i;
	vec2 s1 = ( 1.0 + f * ( 3.0 + f * ( 3.0 - 2.0 * f ) ) ) / 6.0;
	vec2 s0 = 1.0 - s1;
	vec2 q = 1.0 - f;
	vec2 t0 = ( i + 0.5 - q * q * q / ( 6.0 * s0 ) ) / size;
	vec2 t1 = ( i + 1.5 + f * f * f / ( 6.0 * s1 ) ) / size;
	return mix(
		mix( textureCube( envMap, cubeDirection( axis, side, t0 ) ), textureCube( envMap, cubeDirection( axis, side, vec2( t1.x, t0.y ) ) ), s1.x ),
		mix( textureCube( envMap, cubeDirection( axis, side, vec2( t0.x, t1.y ) ) ), textureCube( envMap, cubeDirection( axis, side, t1 ) ), s1.x ),
		s1.y
	);
}
#endif
void main() {
	#ifdef ENVMAP_TYPE_PMREM
		vec4 texColor = textureLod( envMap, backgroundRotation * vWorldDirection, roughnessToMip( backgroundBlurriness ) );
	#else
		vec3 direction = backgroundRotation * vWorldDirection;
		vec4 texColor;
		if ( backgroundBlurriness > 0.0 ) {
			texColor = sampleBlurred( direction );
		} else {
			texColor = textureCube( envMap, direction );
		}
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,zm=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Gm=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Hm=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,Vm=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,Wm=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,qm=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = vec4( dist, 0.0, 0.0, 1.0 );
}`,Xm=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,Ym=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Zm=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,Km=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,Jm=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,$m=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,jm=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Qm=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,t0=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,e0=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,i0=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,n0=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( normalize( normal ) * 0.5 + 0.5, diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,s0=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,r0=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,a0=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,o0=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DIFFUSE_ROUGHNESS
	uniform float diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		uniform sampler2D diffuseRoughnessMap;
	#endif
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_RETROREFLECTION
	uniform float retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
 
		outgoingLight = outgoingLight + sheenSpecularDirect + sheenSpecularIndirect;
 
 	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,l0=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,c0=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,h0=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,u0=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,f0=`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,d0=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,p0=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,m0=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,ie={alphahash_fragment:Od,alphahash_pars_fragment:Bd,alphamap_fragment:kd,alphamap_pars_fragment:zd,alphatest_fragment:Gd,alphatest_pars_fragment:Hd,aomap_fragment:Vd,aomap_pars_fragment:Wd,batching_pars_vertex:qd,batching_vertex:Xd,begin_vertex:Yd,beginnormal_vertex:Zd,bsdfs:Kd,iridescence_fragment:Jd,bumpmap_pars_fragment:$d,clipping_planes_fragment:jd,clipping_planes_pars_fragment:Qd,clipping_planes_pars_vertex:tp,clipping_planes_vertex:ep,color_fragment:ip,color_pars_fragment:np,color_pars_vertex:sp,color_vertex:rp,common:ap,defaultnormal_vertex:op,displacementmap_pars_vertex:lp,displacementmap_vertex:cp,emissivemap_fragment:hp,emissivemap_pars_fragment:up,colorspace_fragment:fp,colorspace_pars_fragment:dp,envmap_fragment:pp,envmap_common_pars_fragment:mp,envmap_pars_fragment:gp,envmap_pars_vertex:xp,envmap_physical_pars_fragment:Rp,envmap_vertex:_p,fog_vertex:vp,fog_pars_vertex:yp,fog_fragment:Mp,fog_pars_fragment:Sp,gradientmap_pars_fragment:bp,lightmap_pars_fragment:wp,lights_lambert_fragment:Ap,lights_lambert_pars_fragment:Ep,lights_pars_begin:Tp,lights_toon_fragment:Cp,lights_toon_pars_fragment:Ip,lights_phong_fragment:Pp,lights_phong_pars_fragment:Lp,lights_physical_fragment:Np,lights_physical_pars_fragment:Dp,lights_fragment_begin:Up,lights_fragment_maps:Fp,lights_fragment_end:Op,lightprobes_pars_fragment:Bp,logdepthbuf_fragment:kp,logdepthbuf_pars_fragment:zp,logdepthbuf_pars_vertex:Gp,logdepthbuf_vertex:Hp,map_fragment:Vp,map_pars_fragment:Wp,map_particle_fragment:qp,map_particle_pars_fragment:Xp,metalnessmap_fragment:Yp,metalnessmap_pars_fragment:Zp,morphinstance_vertex:Kp,morphcolor_vertex:Jp,morphnormal_vertex:$p,morphtarget_pars_vertex:jp,morphtarget_vertex:Qp,normal_fragment_begin:tm,normal_fragment_maps:em,normal_pars_fragment:im,normal_pars_vertex:nm,normal_vertex:sm,normalmap_pars_fragment:rm,clearcoat_normal_fragment_begin:am,clearcoat_normal_fragment_maps:om,clearcoat_pars_fragment:lm,iridescence_pars_fragment:cm,opaque_fragment:hm,packing:um,premultiplied_alpha_fragment:fm,project_vertex:dm,dithering_fragment:pm,dithering_pars_fragment:mm,roughnessmap_fragment:gm,roughnessmap_pars_fragment:xm,shadowmap_pars_fragment:_m,shadowmap_pars_vertex:vm,shadowmap_vertex:ym,shadowmask_pars_fragment:Mm,skinbase_vertex:Sm,skinning_pars_vertex:bm,skinning_vertex:wm,skinnormal_vertex:Am,specularmap_fragment:Em,specularmap_pars_fragment:Tm,tonemapping_fragment:Rm,tonemapping_pars_fragment:Cm,transmission_fragment:Im,transmission_pars_fragment:Pm,uv_pars_fragment:Lm,uv_pars_vertex:Nm,uv_vertex:Dm,worldpos_vertex:Um,background_vert:Fm,background_frag:Om,backgroundCube_vert:Bm,backgroundCube_frag:km,cube_vert:zm,cube_frag:Gm,depth_vert:Hm,depth_frag:Vm,distance_vert:Wm,distance_frag:qm,equirect_vert:Xm,equirect_frag:Ym,linedashed_vert:Zm,linedashed_frag:Km,meshbasic_vert:Jm,meshbasic_frag:$m,meshlambert_vert:jm,meshlambert_frag:Qm,meshmatcap_vert:t0,meshmatcap_frag:e0,meshnormal_vert:i0,meshnormal_frag:n0,meshphong_vert:s0,meshphong_frag:r0,meshphysical_vert:a0,meshphysical_frag:o0,meshtoon_vert:l0,meshtoon_frag:c0,points_vert:h0,points_frag:u0,shadow_vert:f0,shadow_frag:d0,sprite_vert:p0,sprite_frag:m0},_r=class extends $e{constructor(t=1,e={}){super(t,t,e),this.isWebGLCubeRenderTarget=!0;let i={width:t,height:t,depth:1},n=[i,i,i,i,i,i];this.texture=new tr(n),this._setTextureOptions(e),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(t,e){this.texture.type=e.type,this.texture.colorSpace=e.colorSpace,this.texture.generateMipmaps=e.generateMipmaps,this.texture.minFilter=e.minFilter,this.texture.magFilter=e.magFilter;let i={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},n=new bs(5,5,5),r=new Mi({name:"CubemapFromEquirect",uniforms:Zn(i.uniforms),vertexShader:i.vertexShader,fragmentShader:i.fragmentShader,side:ri,blending:cn});r.uniforms.tEquirect.value=e;let a=new be(n,r),o=e.minFilter;return e.minFilter===Wn&&(e.minFilter=si),new ws(1,10,this).update(t,a),e.minFilter=o,a.geometry.dispose(),a.material.dispose(),this}clear(t,e=!0,i=!0,n=!0){let r=t.getRenderTarget();for(let a=0;a<6;a++)t.setRenderTarget(this,a),t.clear(e,i,n);t.setRenderTarget(r)}},Mo=class{constructor(t,e){this._renderer=t,this._name=e,this._cubeCamera=new ws(1,10,null),this._boxMesh=new be(new bs(5,5,5),null),this._cubemapMaterial=null,this._equirectMaterial=null}fromTexture(t,e){let i;return t.mapping===hn||t.mapping===bn?(this._cubemapMaterial===null&&(this._cubemapMaterial=du(this._name)),i=this._cubemapMaterial,i.uniforms.flipEnvMap.value=t.isRenderTargetTexture===!1?-1:1):(this._equirectMaterial===null&&(this._equirectMaterial=fu(this._name)),i=this._equirectMaterial),i.uniforms.envMap.value=t,this.render(e,0,i),e}render(t,e,i){let n=this._boxMesh,r=this._cubeCamera;n.material=i,r.renderTarget=t,r.activeMipmapLevel=e;let a=t.width>>e;t.viewport.set(0,0,a,a),r.update(this._renderer,n),t.viewport.set(0,0,t.width,t.height)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=du(this._name),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=fu(this._name),this._compileMaterial(this._equirectMaterial))}dispose(){this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose(),this._boxMesh.geometry.dispose()}_compileMaterial(t){this._boxMesh.material=t,this._renderer.compile(this._boxMesh,this._cubeCamera.children[0])}};function So(s,t,e){return new _r(s,{minFilter:Wn,generateMipmaps:t,type:Di,colorSpace:Bn,depthBuffer:e})}function Is(s,t,e){return new Mi({name:s,uniforms:t,vertexShader:ie.cube_vert,fragmentShader:e,side:ri,blending:cn,depthTest:!1,depthWrite:!1})}function fu(s){return Is(s+"EquirectangularToCubemap",{envMap:{value:null}},`

		varying vec3 vWorldDirection;

		uniform sampler2D envMap;

		#include <common>

		void main() {

			// Average four subpixel samples to preserve small, bright features.
			vec3 direction = normalize( vWorldDirection );
			vec3 dx = dFdx( direction ) * 0.25;
			vec3 dy = dFdy( direction ) * 0.25;

			vec3 color = textureLod( envMap, equirectUv( normalize( direction - dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction - dx + dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx + dy ) ), 0.0 ).rgb;
			gl_FragColor = vec4( color * 0.25, 1.0 );

		}
	`)}function du(s){return Is(s+"CubemapToCubemap",{envMap:{value:null},flipEnvMap:{value:-1}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float flipEnvMap;

		void main() {

			gl_FragColor = vec4( textureLod( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ), 0.0 ).rgb, 1.0 );

		}
	`)}var g0=256,pu=256,x0=512,fc=class{constructor(t){this._cubeMapGenerator=new Mo(t,"BackgroundBlur"),this._sourceTarget=null,this._blurMaterial=null}fromTexture(t,e,i=null){let n=e*9-1,r=(n<0?Math.max(n+1,0):Math.pow(2,n))/64,a=Math.min(Math.max(xo(6/r),16),g0),o=Math.min(2*a,pu),l=2/o,c=2/a,h=Math.max(Math.sqrt(Math.max(r*r-c*c/3-l*l/6,0)),.25*c);i!==null&&i.width!==a&&(i.dispose(),i=null),i===null&&(i=So(a,!1,!1),i.texture.minFilter=si);let u=this._getSourceTarget(t);this._blurMaterial===null&&(this._blurMaterial=_0());let f=this._blurMaterial.uniforms;return f.envMap.value=u.texture,f.falloff.value=-.5/(h*h),f.level.value=Math.log2(u.width/o),f.sourceSize.value=o,f.radius.value=a>16?Math.ceil(4*h/l):0,this._cubeMapGenerator.render(i,0,this._blurMaterial),i}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._cubeMapGenerator.dispose()}_getSourceTarget(t){let e=t.image,n=t.mapping===hn||t.mapping===bn?e[0].width||e[0].image.width:e.width/8,r=Math.min(Math.max(xo(n),pu),x0);return this._sourceTarget!==null&&this._sourceTarget.width!==r&&(this._sourceTarget.dispose(),this._sourceTarget=null),this._sourceTarget===null&&(this._sourceTarget=So(r,!0,!1)),this._cubeMapGenerator.fromTexture(t,this._sourceTarget),this._sourceTarget}};function _0(){return Is("BackgroundBlur",{envMap:{value:null},falloff:{value:0},level:{value:0},sourceSize:{value:0},radius:{value:0}},`

		#include <common>

		uniform samplerCube envMap;
		uniform float falloff;
		uniform float level;
		uniform int sourceSize;
		uniform int radius;

		varying vec3 vWorldDirection;

		// The texels of a cube map get smaller towards the edges of a face.
		// Taps read a coarser level there, so that they do not skip texels.
		vec3 sampleSource( vec3 tap ) {

			vec3 a = abs( tap );

			float m = max( a.x, max( a.y, a.z ) );

			return textureLod( envMap, tap, m < 1.0 ? level - 2.0 * log2( m ) : level ).rgb;

		}

		void main() {

			vec3 direction = normalize( vWorldDirection );
			float spacing = 2.0 / float( sourceSize );
			vec3 color = vec3( 0.0 );
			float weightSum = 0.0;

			if ( radius > 0 ) {

				vec3 up = abs( direction.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
				vec3 tangent = normalize( cross( up, direction ) );
				vec3 bitangent = cross( direction, tangent );

				// Weight tangent-plane taps by angular Gaussian and solid angle.
				// Uniform bounds prevent loop unrolling.
				int radius2 = radius * radius;

				for ( int i = - radius; i <= radius; i ++ ) {

					int jMax = int( sqrt( float( radius2 - i * i ) + 0.5 ) );
					float ox = float( i ) * spacing;
					vec3 row = direction + ox * tangent;

					for ( int j = 0; j <= jMax; j ++ ) {

						float oy = float( j ) * spacing;
						float r2 = ox * ox + oy * oy;
						float theta = atan( sqrt( r2 ) );
						float invR = inversesqrt( 1.0 + r2 );
						float weight = exp( falloff * theta * theta ) * invR * invR * invR;
						vec3 dy = oy * bitangent;

						color += weight * sampleSource( row + dy );
						weightSum += weight;

						// Mirrored taps share Gaussian and solid angle weights.
						if ( j > 0 ) {

							color += weight * sampleSource( row - dy );
							weightSum += weight;

						}

					}

				}

			} else {

				// Wide blurs pair every texel of the source with its antipode.
				for ( int axis = 0; axis < 3; axis ++ ) {

					for ( int y = 0; y < sourceSize; y ++ ) {

						for ( int x = 0; x < sourceSize; x ++ ) {

							vec2 st = ( vec2( float( x ), float( y ) ) + 0.5 ) * spacing - 1.0;

							vec3 d = axis == 0 ? vec3( 1.0, st ) : axis == 1 ? vec3( st.x, 1.0, st.y ) : vec3( st, 1.0 );
							float r2 = dot( d, d );
							float solidAngle = inversesqrt( r2 * r2 * r2 );
							float theta = acos( clamp( dot( direction, d * inversesqrt( r2 ) ), - 1.0, 1.0 ) );
							float weight = exp( falloff * theta * theta ) * solidAngle;

							color += weight * textureLod( envMap, d, level ).rgb;
							weightSum += weight;

							theta = PI - theta;
							weight = exp( falloff * theta * theta ) * solidAngle;

							color += weight * textureLod( envMap, - d, level ).rgb;
							weightSum += weight;

						}

					}

				}

			}

			gl_FragColor = vec4( color / weightSum, 1.0 );

		}
	`)}var Et={common:{diffuse:{value:new me(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new Yt},alphaMap:{value:null},alphaMapTransform:{value:new Yt},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new Yt}},envmap:{envMap:{value:null},envMapRotation:{value:new Yt},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new Yt}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new Yt}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new Yt},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new Yt},normalScale:{value:new le(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new Yt},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new Yt}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new Yt}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new Yt}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new me(16777215)}},lights:{ambientLightColor:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:[]},probesMin:{value:[]},probesMax:{value:[]},probesResolution:{value:[]},probesIntensity:{value:[]}},points:{diffuse:{value:new me(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new Yt},alphaTest:{value:0},uvTransform:{value:new Yt}},sprite:{diffuse:{value:new me(16777215)},opacity:{value:1},center:{value:new le(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new Yt},alphaMap:{value:null},alphaMapTransform:{value:new Yt},alphaTest:{value:0}}},Ji={basic:{uniforms:Qe([Et.common,Et.specularmap,Et.envmap,Et.aomap,Et.lightmap,Et.fog]),vertexShader:ie.meshbasic_vert,fragmentShader:ie.meshbasic_frag},lambert:{uniforms:Qe([Et.common,Et.specularmap,Et.envmap,Et.aomap,Et.lightmap,Et.emissivemap,Et.bumpmap,Et.normalmap,Et.displacementmap,Et.fog,Et.lights,{emissive:{value:new me(0)},envMapIntensity:{value:1}}]),vertexShader:ie.meshlambert_vert,fragmentShader:ie.meshlambert_frag},phong:{uniforms:Qe([Et.common,Et.specularmap,Et.envmap,Et.aomap,Et.lightmap,Et.emissivemap,Et.bumpmap,Et.normalmap,Et.displacementmap,Et.fog,Et.lights,{emissive:{value:new me(0)},specular:{value:new me(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:ie.meshphong_vert,fragmentShader:ie.meshphong_frag},standard:{uniforms:Qe([Et.common,Et.envmap,Et.aomap,Et.lightmap,Et.emissivemap,Et.bumpmap,Et.normalmap,Et.displacementmap,Et.roughnessmap,Et.metalnessmap,Et.fog,Et.lights,{emissive:{value:new me(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:ie.meshphysical_vert,fragmentShader:ie.meshphysical_frag},toon:{uniforms:Qe([Et.common,Et.aomap,Et.lightmap,Et.emissivemap,Et.bumpmap,Et.normalmap,Et.displacementmap,Et.gradientmap,Et.fog,Et.lights,{emissive:{value:new me(0)}}]),vertexShader:ie.meshtoon_vert,fragmentShader:ie.meshtoon_frag},matcap:{uniforms:Qe([Et.common,Et.bumpmap,Et.normalmap,Et.displacementmap,Et.fog,{matcap:{value:null}}]),vertexShader:ie.meshmatcap_vert,fragmentShader:ie.meshmatcap_frag},points:{uniforms:Qe([Et.points,Et.fog]),vertexShader:ie.points_vert,fragmentShader:ie.points_frag},dashed:{uniforms:Qe([Et.common,Et.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:ie.linedashed_vert,fragmentShader:ie.linedashed_frag},depth:{uniforms:Qe([Et.common,Et.displacementmap]),vertexShader:ie.depth_vert,fragmentShader:ie.depth_frag},normal:{uniforms:Qe([Et.common,Et.bumpmap,Et.normalmap,Et.displacementmap,{opacity:{value:1}}]),vertexShader:ie.meshnormal_vert,fragmentShader:ie.meshnormal_frag},sprite:{uniforms:Qe([Et.sprite,Et.fog]),vertexShader:ie.sprite_vert,fragmentShader:ie.sprite_frag},background:{uniforms:{uvTransform:{value:new Yt},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:ie.background_vert,fragmentShader:ie.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new Yt}},vertexShader:ie.backgroundCube_vert,fragmentShader:ie.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:ie.cube_vert,fragmentShader:ie.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:ie.equirect_vert,fragmentShader:ie.equirect_frag},distance:{uniforms:Qe([Et.common,Et.displacementmap,{referencePosition:{value:new z},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:ie.distance_vert,fragmentShader:ie.distance_frag},shadow:{uniforms:Qe([Et.lights,Et.fog,{color:{value:new me(0)},opacity:{value:1}}]),vertexShader:ie.shadow_vert,fragmentShader:ie.shadow_frag}};Ji.physical={uniforms:Qe([Ji.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new Yt},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new Yt},clearcoatNormalScale:{value:new le(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new Yt},diffuseRoughness:{value:0},diffuseRoughnessMap:{value:null},diffuseRoughnessMapTransform:{value:new Yt},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new Yt},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new Yt},sheen:{value:0},sheenColor:{value:new me(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new Yt},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new Yt},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new Yt},transmissionSamplerSize:{value:new le},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new Yt},attenuationDistance:{value:0},attenuationColor:{value:new me(0)},specularColor:{value:new me(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new Yt},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new Yt},anisotropyVector:{value:new le},anisotropyMap:{value:null},anisotropyMapTransform:{value:new Yt}}]),vertexShader:ie.meshphysical_vert,fragmentShader:ie.meshphysical_frag};var vo={r:0,b:0,g:0},v0=new ve,Du=new Yt;Du.set(-1,0,0,0,1,0,0,0,1);function y0(s,t,e,i,n,r){let a=new me(0),o=n===!0?0:1,l,c,h=null,u=0,f=null,m=new WeakMap,g=null;function x(A){let b=A.isScene===!0?A.background:null;if(b&&b.isTexture){let _=b.mapping;(_===hn||_===bn||_===or||_===lr)&&A.backgroundBlurriness>0&&b.isPMREMTexture===!1?b=d(A):b=t.get(b)}return b}function d(A){let b=A.background,_=m.get(A);_===void 0&&(_={texture:null,version:0,blurriness:0,renderTarget:null,onTextureDispose:function(){_.texture.removeEventListener("dispose",_.onTextureDispose),_.texture=null,_.renderTarget.dispose(),_.renderTarget=null}},m.set(A,_));let M=A.backgroundBlurriness;if(_.texture!==b||_.version!==b.pmremVersion||_.blurriness!==M){let R=b.image;if(!(R&&(b.isCubeTexture===!0?R.length===6&&R.includes(void 0)===!1:R.height>0)))return null;g===null&&(g=new fc(s)),_.renderTarget=g.fromTexture(b,M,_.renderTarget),_.texture!==b&&(_.texture!==null&&_.texture.removeEventListener("dispose",_.onTextureDispose),b.addEventListener("dispose",_.onTextureDispose),_.texture=b),_.version=b.pmremVersion,_.blurriness=M}return _.renderTarget.texture}function p(A){let b=!1,_=x(A);_===null?v(a,o):_&&_.isColor&&(v(_,1),b=!0);let M=s.xr.getEnvironmentBlendMode();M==="additive"?e.buffers.color.setClear(0,0,0,1,r):M==="alpha-blend"&&e.buffers.color.setClear(0,0,0,0,r),(s.autoClear||b)&&(e.buffers.depth.setTest(!0),e.buffers.depth.setMask(!0),e.buffers.color.setMask(!0),s.clear(s.autoClearColor,s.autoClearDepth,s.autoClearStencil))}function y(A,b){let _=x(b);_&&_.isCubeTexture?(c===void 0&&(c=new be(new bs(1,1,1),new Mi({name:"BackgroundCubeMaterial",uniforms:Zn(Ji.backgroundCube.uniforms),vertexShader:Ji.backgroundCube.vertexShader,fragmentShader:Ji.backgroundCube.fragmentShader,side:ri,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute("normal"),c.geometry.deleteAttribute("uv"),c.onBeforeRender=function(M,R,T){this.matrixWorld.copyPosition(T.matrixWorld)},Object.defineProperty(c.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),i.update(c)),c.material.uniforms.envMap.value=_,c.material.uniforms.backgroundBlurriness.value=b.backgroundBlurriness,c.material.uniforms.backgroundIntensity.value=b.backgroundIntensity,c.material.uniforms.backgroundRotation.value.setFromMatrix4(v0.makeRotationFromEuler(b.backgroundRotation)).transpose(),_.isRenderTargetTexture===!1&&c.material.uniforms.backgroundRotation.value.premultiply(Du),c.material.toneMapped=re.getTransfer(_.colorSpace)!==Se,(h!==_||u!==_.version||f!==s.toneMapping)&&(c.material.needsUpdate=!0,h=_,u=_.version,f=s.toneMapping),c.layers.enableAll(),A.unshift(c,c.geometry,c.material,0,0,null)):_&&_.isTexture&&(l===void 0&&(l=new be(new nr(2,2),new Mi({name:"BackgroundMaterial",uniforms:Zn(Ji.background.uniforms),vertexShader:Ji.background.vertexShader,fragmentShader:Ji.background.fragmentShader,side:Ni,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute("normal"),Object.defineProperty(l.material,"map",{get:function(){return this.uniforms.t2D.value}}),i.update(l)),l.material.uniforms.t2D.value=_,l.material.uniforms.backgroundIntensity.value=b.backgroundIntensity,l.material.toneMapped=re.getTransfer(_.colorSpace)!==Se,_.matrixAutoUpdate===!0&&_.updateMatrix(),l.material.uniforms.uvTransform.value.copy(_.matrix),(h!==_||u!==_.version||f!==s.toneMapping)&&(l.material.needsUpdate=!0,h=_,u=_.version,f=s.toneMapping),l.layers.enableAll(),A.unshift(l,l.geometry,l.material,0,0,null))}function v(A,b){A.getRGB(vo,ec(s)),e.buffers.color.setClear(vo.r,vo.g,vo.b,b,r)}function S(){c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0),l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0),m=new WeakMap,g!==null&&(g.dispose(),g=null)}return{getClearColor:function(){return a},setClearColor:function(A,b=1){a.set(A),o=b,v(a,o)},getClearAlpha:function(){return o},setClearAlpha:function(A){o=A,v(a,o)},render:p,addToRenderList:y,dispose:S}}function M0(s,t){let e=s.getParameter(s.MAX_VERTEX_ATTRIBS),i={},n=f(null),r=n,a=!1;function o(P,D,L,U,O){let V=!1,B=u(P,U,L,D);r!==B&&(r=B,c(r.object)),V=m(P,U,L,O),V&&g(P,U,L,O),O!==null&&t.update(O,s.ELEMENT_ARRAY_BUFFER),(V||a)&&(a=!1,S(P,D,L,U),O!==null&&s.bindBuffer(s.ELEMENT_ARRAY_BUFFER,t.get(O).buffer))}function l(){return s.createVertexArray()}function c(P){return s.bindVertexArray(P)}function h(P){return s.deleteVertexArray(P)}function u(P,D,L,U){let O=U.wireframe===!0,V=i[D.id];V===void 0&&(V={},i[D.id]=V);let B=P.isInstancedMesh===!0?P.id:0,j=V[B];j===void 0&&(j={},V[B]=j);let X=j[L.id];X===void 0&&(X={},j[L.id]=X);let $=X[O];return $===void 0&&($=f(l()),X[O]=$),$}function f(P){let D=[],L=[],U=[];for(let O=0;O<e;O++)D[O]=0,L[O]=0,U[O]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:D,enabledAttributes:L,attributeDivisors:U,object:P,attributes:{},index:null}}function m(P,D,L,U){let O=r.attributes,V=D.attributes,B=0,j=L.getAttributes();for(let X in j)if(j[X].location>=0){let gt=O[X],Tt=V[X];if(Tt===void 0&&(X==="instanceMatrix"&&P.instanceMatrix&&(Tt=P.instanceMatrix),X==="instanceColor"&&P.instanceColor&&(Tt=P.instanceColor)),gt===void 0||gt.attribute!==Tt||Tt&&gt.data!==Tt.data)return!0;B++}return r.attributesNum!==B||r.index!==U}function g(P,D,L,U){let O={},V=D.attributes,B=0,j=L.getAttributes();for(let X in j)if(j[X].location>=0){let gt=V[X];gt===void 0&&(X==="instanceMatrix"&&P.instanceMatrix&&(gt=P.instanceMatrix),X==="instanceColor"&&P.instanceColor&&(gt=P.instanceColor));let Tt={};Tt.attribute=gt,gt&&gt.data&&(Tt.data=gt.data),O[X]=Tt,B++}r.attributes=O,r.attributesNum=B,r.index=U}function x(){let P=r.newAttributes;for(let D=0,L=P.length;D<L;D++)P[D]=0}function d(P){p(P,0)}function p(P,D){let L=r.newAttributes,U=r.enabledAttributes,O=r.attributeDivisors;L[P]=1,U[P]===0&&(s.enableVertexAttribArray(P),U[P]=1),O[P]!==D&&(s.vertexAttribDivisor(P,D),O[P]=D)}function y(){let P=r.newAttributes,D=r.enabledAttributes;for(let L=0,U=D.length;L<U;L++)D[L]!==P[L]&&(s.disableVertexAttribArray(L),D[L]=0)}function v(P,D,L,U,O,V,B){B===!0?s.vertexAttribIPointer(P,D,L,O,V):s.vertexAttribPointer(P,D,L,U,O,V)}function S(P,D,L,U){x();let O=U.attributes,V=L.getAttributes(),B=D.defaultAttributeValues;for(let j in V){let X=V[j];if(X.location>=0){let $=O[j];if($===void 0&&(j==="instanceMatrix"&&P.instanceMatrix&&($=P.instanceMatrix),j==="instanceColor"&&P.instanceColor&&($=P.instanceColor)),$!==void 0){let gt=$.normalized,Tt=$.itemSize,Zt=t.get($);if(Zt===void 0)continue;let Q=Zt.buffer,G=Zt.type,Y=Zt.bytesPerElement,rt=G===s.INT||G===s.UNSIGNED_INT||$.gpuType===Da;if($.isInterleavedBufferAttribute){let et=$.data,ct=et.isInterleavedBuffer===!0?et.stride:et.itemSize,Ot=$.offset;if(et.isInstancedInterleavedBuffer||et.isInstancedBufferAttribute){for(let bt=0;bt<X.locationSize;bt++)p(X.location+bt,et.meshPerAttribute);P.isInstancedMesh!==!0&&U._maxInstanceCount===void 0&&(U._maxInstanceCount=et.meshPerAttribute*et.count)}else for(let bt=0;bt<X.locationSize;bt++)d(X.location+bt);s.bindBuffer(s.ARRAY_BUFFER,Q);for(let bt=0;bt<X.locationSize;bt++)v(X.location+bt,Tt/X.locationSize,G,gt,ct*Y,(Ot+Tt/X.locationSize*bt)*Y,rt)}else{if($.isInstancedBufferAttribute){for(let et=0;et<X.locationSize;et++)p(X.location+et,$.meshPerAttribute);P.isInstancedMesh!==!0&&U._maxInstanceCount===void 0&&(U._maxInstanceCount=$.meshPerAttribute*$.count)}else for(let et=0;et<X.locationSize;et++)d(X.location+et);s.bindBuffer(s.ARRAY_BUFFER,Q);for(let et=0;et<X.locationSize;et++)v(X.location+et,Tt/X.locationSize,G,gt,Tt*Y,Tt/X.locationSize*et*Y,rt)}}else if(B!==void 0){let gt=B[j];if(gt!==void 0)switch(gt.length){case 2:s.vertexAttrib2fv(X.location,gt);break;case 3:s.vertexAttrib3fv(X.location,gt);break;case 4:s.vertexAttrib4fv(X.location,gt);break;default:s.vertexAttrib1fv(X.location,gt)}}}}y()}function A(){R();for(let P in i){let D=i[P];for(let L in D){let U=D[L];for(let O in U){let V=U[O];for(let B in V)h(V[B].object),delete V[B];delete U[O]}}delete i[P]}}function b(P){if(i[P.id]===void 0)return;let D=i[P.id];for(let L in D){let U=D[L];for(let O in U){let V=U[O];for(let B in V)h(V[B].object),delete V[B];delete U[O]}}delete i[P.id]}function _(P){for(let D in i){let L=i[D];for(let U in L){let O=L[U];if(O[P.id]===void 0)continue;let V=O[P.id];for(let B in V)h(V[B].object),delete V[B];delete O[P.id]}}}function M(P){for(let D in i){let L=i[D],U=P.isInstancedMesh===!0?P.id:0,O=L[U];if(O!==void 0){for(let V in O){let B=O[V];for(let j in B)h(B[j].object),delete B[j];delete O[V]}delete L[U],Object.keys(L).length===0&&delete i[D]}}}function R(){T(),a=!0,r!==n&&(r=n,c(r.object))}function T(){n.geometry=null,n.program=null,n.wireframe=!1}return{setup:o,reset:R,resetDefaultState:T,dispose:A,releaseStatesOfGeometry:b,releaseStatesOfObject:M,releaseStatesOfProgram:_,initAttributes:x,enableAttribute:d,disableUnusedAttributes:y}}function S0(s,t,e){let i;function n(l){i=l}function r(l,c){s.drawArrays(i,l,c),e.update(c,i,1)}function a(l,c,h){h!==0&&(s.drawArraysInstanced(i,l,c,h),e.update(c,i,h))}function o(l,c,h){if(h===0)return;t.get("WEBGL_multi_draw").multiDrawArraysWEBGL(i,l,0,c,0,h);let f=0;for(let m=0;m<h;m++)f+=c[m];e.update(f,i,1)}this.setMode=n,this.render=r,this.renderInstances=a,this.renderMultiDraw=o}function b0(s,t,e,i){let n;function r(){if(n!==void 0)return n;if(t.has("EXT_texture_filter_anisotropic")===!0){let _=t.get("EXT_texture_filter_anisotropic");n=s.getParameter(_.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else n=0;return n}function a(_){return!(_!==gi&&i.convert(_)!==s.getParameter(s.IMPLEMENTATION_COLOR_READ_FORMAT))}function o(_){let M=_===Di&&(t.has("EXT_color_buffer_half_float")||t.has("EXT_color_buffer_float"));return!(_!==pi&&_!==Si&&!M&&i.convert(_)!==s.getParameter(s.IMPLEMENTATION_COLOR_READ_TYPE))}function l(_){if(_==="highp"){if(s.getShaderPrecisionFormat(s.VERTEX_SHADER,s.HIGH_FLOAT).precision>0&&s.getShaderPrecisionFormat(s.FRAGMENT_SHADER,s.HIGH_FLOAT).precision>0)return"highp";_="mediump"}return _==="mediump"&&s.getShaderPrecisionFormat(s.VERTEX_SHADER,s.MEDIUM_FLOAT).precision>0&&s.getShaderPrecisionFormat(s.FRAGMENT_SHADER,s.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let c=e.precision!==void 0?e.precision:"highp",h=l(c);h!==c&&(Xt("WebGLRenderer:",c,"not supported, using",h,"instead."),c=h);let u=e.reversedDepthBuffer===!0&&t.has("EXT_clip_control"),f=e.logarithmicDepthBuffer===!0&&u===!1;e.reversedDepthBuffer===!0&&u===!1&&Xt("WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer."),e.logarithmicDepthBuffer===!0&&u===!0&&Xt("WebGLRenderer: Logarithmic depth buffer is ignored when reversed depth buffer is enabled.");let m=s.getParameter(s.MAX_TEXTURE_IMAGE_UNITS),g=s.getParameter(s.MAX_VERTEX_TEXTURE_IMAGE_UNITS),x=s.getParameter(s.MAX_TEXTURE_SIZE),d=s.getParameter(s.MAX_CUBE_MAP_TEXTURE_SIZE),p=s.getParameter(s.MAX_VERTEX_ATTRIBS),y=s.getParameter(s.MAX_VERTEX_UNIFORM_VECTORS),v=s.getParameter(s.MAX_VARYING_VECTORS),S=s.getParameter(s.MAX_FRAGMENT_UNIFORM_VECTORS),A=s.getParameter(s.MAX_SAMPLES),b=s.getParameter(s.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:r,getMaxPrecision:l,textureFormatReadable:a,textureTypeReadable:o,precision:c,logarithmicDepthBuffer:f,reversedDepthBuffer:u,maxTextures:m,maxVertexTextures:g,maxTextureSize:x,maxCubemapSize:d,maxAttributes:p,maxVertexUniforms:y,maxVaryings:v,maxFragmentUniforms:S,maxSamples:A,samples:b}}function w0(s){let t=this,e=null,i=0,n=!1,r=!1,a=new Pi,o=new Yt,l={value:null,needsUpdate:!1};this.uniform=l,this.numPlanes=0,this.numIntersection=0,this.init=function(u,f){let m=u.length!==0||f||i!==0||n;return n=f,i=u.length,m},this.beginShadows=function(){r=!0,h(null)},this.endShadows=function(){r=!1},this.setGlobalState=function(u,f){e=h(u,f,0)},this.setState=function(u,f,m){let g=u.clippingPlanes,x=u.clipIntersection,d=u.clipShadows,p=s.get(u);if(!n||g===null||g.length===0||r&&!d)r?h(null):c();else{let y=r?0:i,v=y*4,S=p.clippingState||null;l.value=S,S=h(g,f,v,m);for(let A=0;A!==v;++A)S[A]=e[A];p.clippingState=S,this.numIntersection=x?this.numPlanes:0,this.numPlanes+=y}};function c(){l.value!==e&&(l.value=e,l.needsUpdate=i>0),t.numPlanes=i,t.numIntersection=0}function h(u,f,m,g){let x=u!==null?u.length:0,d=null;if(x!==0){if(d=l.value,g!==!0||d===null){let p=m+x*4,y=f.matrixWorldInverse;o.getNormalMatrix(y),(d===null||d.length<p)&&(d=new Float32Array(p));for(let v=0,S=m;v!==x;++v,S+=4)a.copy(u[v]).applyMatrix4(y,o),a.normal.toArray(d,S),d[S+3]=a.constant}l.value=d,l.needsUpdate=!0}return t.numPlanes=x,t.numIntersection=0,d}}var mu=256,A0=3,E0=20,Uu=256,Fu=16,T0=3,R0=new z,C0=new me,bo=class s{constructor(t){this._renderer=t,this._cubeSize=0,this._sourceTarget=null,this._cubeMapGenerator=new Mo(t,"PMREM"),this._blurMaterial=null,this._ggxMaterial=null,this._integrationMaterial=null}fromScene(t,e=0,i=.1,n=100,r={}){let{size:a=256,position:o=R0}=r,l=this._renderer;this._setSize(a);let c=this._allocateTarget(),h=this._getSourceTarget(!0);e>0&&(h.texture.mipmapsAutoUpdate=!1);let u=l.autoClear,f=l.autoClearColor,m=l.autoClearDepth,g=l.autoClearStencil,x=t.background;l.autoClear=!0,l.autoClearColor=!0,l.autoClearDepth=!0,l.autoClearStencil=!0,x===null&&(t.background=l.getClearColor(C0));let d=new ws(i,n,h);return d.position.copy(o),d.update(l,t),l.autoClear=u,l.autoClearColor=f,l.autoClearDepth=m,l.autoClearStencil=g,t.background=x,e>0&&(h.texture.mipmapsAutoUpdate=!0,this._blur(c,e)),this._applyPMREM(c),c}fromEquirectangular(t,e=null){return this._fromTexture(t,e)}fromCubemap(t,e=null){return this._fromTexture(t,e)}compileCubemapShader(){this._cubeMapGenerator.compileCubemapShader()}compileEquirectangularShader(){this._cubeMapGenerator.compileEquirectangularShader()}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._ggxMaterial!==null&&this._ggxMaterial.dispose(),this._integrationMaterial!==null&&this._integrationMaterial.dispose(),this._cubeMapGenerator.dispose()}static lodToRoughness(t,e){return e>0?1-Math.sqrt(1-t/e):0}_setSize(t){this._cubeSize=Math.max(mu,xo(t))}_fromTexture(t,e){t.mapping===hn||t.mapping===bn?this._setSize(t.image.length===0?mu:t.image[0].width||t.image[0].image.width):this._setSize(t.image.width/4);let i=e||this._allocateTarget();return this._cubeMapGenerator.fromTexture(t,this._getSourceTarget()),this._applyPMREM(i),i}_allocateTarget(){let t=this._cubeSize,e=So(t,!1,!1),i=Math.log2(t)-A0;for(let n=0;n<=i;n++)e.texture.mipmaps.push({width:t>>n,height:t>>n});return e.texture.name="PMREM",e.texture.isPMREMTexture=!0,e}_getSourceTarget(t=!1){let e=this._cubeSize,i=this._sourceTarget;return(i===null||i.width!==e||t&&i.depthBuffer===!1)&&(i!==null&&i.dispose(),this._sourceTarget=So(e,!0,t)),this._sourceTarget}_applyPMREM(t){this._ggxMaterial===null&&(this._ggxMaterial=I0(),this._integrationMaterial=P0());let e=this._cubeSize,i=t.texture.mipmaps.length-1,n=this._ggxMaterial.uniforms;n.envMap.value=this._sourceTarget.texture;let r=this._integrationMaterial.uniforms;r.envMap.value=this._sourceTarget.texture,r.sourceLod.value=Math.log2(e/Fu);for(let a=0;a<=i;a++){let o=s.lodToRoughness(a,i);if(a>i-T0)r.roughness.value=o,this._cubeMapGenerator.render(t,a,this._integrationMaterial);else{let l=o>0?Math.log2(e)+.5*Math.log2(6/(Uu*Math.pow(o,4)))+.5:0;n.roughness.value=o,n.lodBias.value=l,this._cubeMapGenerator.render(t,a,this._ggxMaterial)}}}_blur(t,e){this._blurMaterial===null&&(this._blurMaterial=L0());let i=this._blurMaterial,n=i.uniforms,r=this._sourceTarget;n.sigma.value=Math.min(e,Math.PI)/Math.SQRT2,n.envMap.value=r.texture,this._cubeMapGenerator.render(t,0,i),n.envMap.value=t.texture,this._cubeMapGenerator.render(r,0,i)}};function I0(){return Is("PMREMGGXConvolution",{envMap:{value:null},roughness:{value:0},lodBias:{value:0}},`

		#define GGX_SAMPLES ${Uu}u

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float lodBias;

		#include <common>

		// Van der Corput radical inverse
		float radicalInverse_VdC( uint bits ) {

			bits = ( bits << 16u ) | ( bits >> 16u );
			bits = ( ( bits & 0x55555555u ) << 1u ) | ( ( bits & 0xAAAAAAAAu ) >> 1u );
			bits = ( ( bits & 0x33333333u ) << 2u ) | ( ( bits & 0xCCCCCCCCu ) >> 2u );
			bits = ( ( bits & 0x0F0F0F0Fu ) << 4u ) | ( ( bits & 0xF0F0F0F0u ) >> 4u );
			bits = ( ( bits & 0x00FF00FFu ) << 8u ) | ( ( bits & 0xFF00FF00u ) >> 8u );
			return float( bits ) * 2.3283064365386963e-10; // / 0x100000000

		}

		// Hammersley sequence
		vec2 hammersley( uint i, uint N ) {

			return vec2( float( i ) / float( N ), radicalInverse_VdC( i ) );

		}

		void main() {

			vec3 N = normalize( vWorldDirection );

			// For very low roughness, just sample the environment directly
			if ( roughness < 0.001 ) {

				gl_FragColor = vec4( textureLod( envMap, N, 0.0 ).rgb, 1.0 );
				return;

			}

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			// Tangent space basis for VNDF sampling
			vec3 up = abs( N.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, N ) );
			vec3 bitangent = cross( N, tangent );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			for ( uint i = 0u; i < GGX_SAMPLES; i ++ ) {

				vec2 Xi = hammersley( i, GGX_SAMPLES );

				// With V = N, sample the reflected direction directly.
				float invQ = 1.0 / ( 1.0 - Xi.x + alpha2 * Xi.x );
				float NdotL = ( 1.0 - Xi.x - alpha2 * Xi.x ) * invQ;

				if ( NdotL > 0.0 ) {

					float phi = 2.0 * PI * Xi.y;
					float sinTheta = 2.0 * alpha * sqrt( Xi.x * ( 1.0 - Xi.x ) ) * invQ;
					vec3 L = N * NdotL + ( tangent * cos( phi ) + bitangent * sin( phi ) ) * sinTheta;

					// Match the source mip to the sample's solid angle. The terms
					// independent of the sample are precomputed in lodBias.
					float d = alpha2 * invQ;
					float lod = max( log2( d ) + lodBias, 0.0 );

					// Weight by NdotL for the split-sum approximation
					prefilteredColor += textureLod( envMap, L, lod ).rgb * NdotL;
					totalWeight += NdotL;

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function P0(){return Is("PMREMGGXIntegration",{envMap:{value:null},roughness:{value:0},sourceLod:{value:0},sourceSize:{value:Fu}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float sourceLod;
		uniform int sourceSize;

		void main() {

			vec3 N = normalize( vWorldDirection );

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			float texelSize = 2.0 / float( sourceSize );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			// Pair opposite texels: only the one in N's hemisphere contributes.
			for ( int face = 0; face < 3; face ++ ) {

				for ( int y = 0; y < sourceSize; y ++ ) {

					for ( int x = 0; x < sourceSize; x ++ ) {

						vec2 uv = ( vec2( x, y ) + 0.5 ) * texelSize - 1.0;
						vec3 texelDirection = face == 0 ? vec3( 1.0, uv ) : ( face == 1 ? vec3( uv.x, 1.0, uv.y ) : vec3( uv, 1.0 ) );

						float invDistance = inversesqrt( 1.0 + dot( uv, uv ) );
						float NdotL = dot( N, texelDirection );
						texelDirection *= NdotL < 0.0 ? - 1.0 : 1.0;
						NdotL = abs( NdotL ) * invDistance;

						// With V = N, NdotH squared is ( 1 + NdotL ) / 2. Common factors
						// in the GGX distribution and texel solid angle cancel when normalized.
						float d = 1.0 + alpha2 + ( alpha2 - 1.0 ) * NdotL;
						float weight = NdotL * invDistance * invDistance * invDistance / ( d * d );

						prefilteredColor += textureLod( envMap, texelDirection, sourceLod ).rgb * weight;
						totalWeight += weight;

					}

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function L0(){return Is("PMREMSphericalGaussianBlur",{envMap:{value:null},sigma:{value:0}},`

		#define SAMPLES ${E0}
		#define GOLDEN_ANGLE 2.39996322973

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float sigma;

		#include <common>

		void main() {

			vec3 outputDirection = normalize( vWorldDirection );

			vec3 up = abs( outputDirection.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, outputDirection ) );
			vec3 bitangent = cross( outputDirection, tangent );

			// Truncate the kernel at three standard deviations or at the antipode.
			float thetaMax = min( 3.0 * sigma, PI );
			float truncation = 1.0 - exp( - 0.5 * thetaMax * thetaMax / ( sigma * sigma ) );

			vec3 accumColor = vec3( 0.0 );
			float accumWeight = 0.0;

			for ( int i = 0; i < SAMPLES; i ++ ) {

				// Stratified inverse-CDF sampling of the Gaussian, placed on a golden-angle spiral.
				float stratum = ( float( i ) + 0.5 ) / float( SAMPLES );
				float theta = sigma * sqrt( - 2.0 * log( 1.0 - stratum * truncation ) );
				float phi = float( i ) * GOLDEN_ANGLE;

				vec3 offset = cos( phi ) * tangent + sin( phi ) * bitangent;
				vec3 sampleDirection = cos( theta ) * outputDirection + sin( theta ) * offset;

				// Correct the planar sample density to solid angle.
				float weight = sin( theta ) / theta;

				accumColor += weight * textureLod( envMap, sampleDirection, 0.0 ).rgb;
				accumWeight += weight;

			}

			gl_FragColor = vec4( accumColor / accumWeight, 1.0 );

		}
	`)}function N0(s){let t=new WeakMap,e=new WeakMap,i=null;function n(f,m=!1){return f==null?null:m?a(f):r(f)}function r(f){if(f&&f.isTexture){let m=f.mapping;if(m===or||m===lr)if(t.has(f)){let g=t.get(f).texture;return o(g,f.mapping)}else{let g=f.image;if(g&&g.height>0){let x=new _r(g.height);return x.fromEquirectangularTexture(s,f),t.set(f,x),f.addEventListener("dispose",c),o(x.texture,f.mapping)}else return null}}return f}function a(f){if(f&&f.isTexture&&f.isPMREMTexture!==!0){let m=f.mapping,g=m===or||m===lr,x=m===hn||m===bn;if(g||x){let d=e.get(f),p=d!==void 0?d.texture.pmremVersion:0;if(f.isRenderTargetTexture&&f.pmremVersion!==p)return i===null&&(i=new bo(s)),d=g?i.fromEquirectangular(f,d):i.fromCubemap(f,d),d.texture.pmremVersion=f.pmremVersion,e.set(f,d),d.texture;if(d!==void 0)return d.texture;{let y=f.image;return g&&y&&y.height>0||x&&y&&l(y)?(i===null&&(i=new bo(s)),d=g?i.fromEquirectangular(f):i.fromCubemap(f),d.texture.pmremVersion=f.pmremVersion,e.set(f,d),f.addEventListener("dispose",h),d.texture):null}}}return f}function o(f,m){return m===or?f.mapping=hn:m===lr&&(f.mapping=bn),f}function l(f){let m=0,g=6;for(let x=0;x<g;x++)f[x]!==void 0&&m++;return m===g}function c(f){let m=f.target;m.removeEventListener("dispose",c);let g=t.get(m);g!==void 0&&(t.delete(m),g.dispose())}function h(f){let m=f.target;m.removeEventListener("dispose",h);let g=e.get(m);g!==void 0&&(e.delete(m),g.dispose())}function u(){t=new WeakMap,e=new WeakMap,i!==null&&(i.dispose(),i=null)}return{get:n,dispose:u}}function D0(s){let t={};function e(i){if(t[i]!==void 0)return t[i];let n=s.getExtension(i);return t[i]=n,n}return{has:function(i){return e(i)!==null},init:function(){e("EXT_color_buffer_float"),e("WEBGL_clip_cull_distance"),e("OES_texture_float_linear"),e("EXT_color_buffer_half_float"),e("WEBGL_multisampled_render_to_texture"),e("WEBGL_render_shared_exponent")},get:function(i){let n=e(i);return n===null&&Hi("WebGLRenderer: "+i+" extension not supported."),n}}}function U0(s,t,e,i){let n={},r=new WeakMap,a=new FinalizationRegistry(g=>delete n[g]);function o(g){l(g.target)}function l(g){g.index!==null&&t.remove(g.index);for(let d in g.attributes)t.remove(g.attributes[d]);g.removeEventListener("dispose",o),delete n[g.id],a.unregister(g);let x=r.get(g);x&&(t.remove(x),r.delete(g)),i.releaseStatesOfGeometry(g),g.isInstancedBufferGeometry===!0&&delete g._maxInstanceCount,e.memory.geometries--}function c(g,x){return n[x.id]!==void 0||(x.addEventListener("dispose",o),n[x.id]=new WeakRef(x),a.register(x,x.id,x),e.memory.geometries++),x}function h(g){let x=g.attributes;for(let d in x)t.update(x[d],s.ARRAY_BUFFER)}function u(g){let x=g.index,d=g.attributes.position,p=0;if(d===void 0)return;let y=x!==null?x.count:d.count-1,v=d.count>=65535?Qs:js,S=new v(Math.ceil(y/3)*6,1),A=S.array;if(x!==null){let _=x.array;p=x.version;for(let M=0,R=0;M<y;M+=3){let T=_[M+0],P=_[M+1],D=_[M+2];A[R++]=T,A[R++]=P,A[R++]=P,A[R++]=D,A[R++]=D,A[R++]=T}}else{p=d.version;for(let _=0,M=0;_<y;_+=3){let R=_+0,T=_+1,P=_+2;A[M++]=R,A[M++]=T,A[M++]=T,A[M++]=P,A[M++]=P,A[M++]=R}}S.version=p;let b=r.get(g);b&&t.remove(b),r.set(g,S)}function f(g){let x=r.get(g);if(x){let d=g.index;d!==null&&x.version<d.version&&u(g)}else u(g);return r.get(g)}function m(){for(let g in n){let x=n[g].deref();x!==void 0&&l(x)}}return{get:c,update:h,getWireframeAttribute:f,dispose:m}}function F0(s,t,e){let i;function n(u){i=u}let r,a;function o(u){r=u.type,a=u.bytesPerElement}function l(u,f){s.drawElements(i,f,r,u*a),e.update(f,i,1)}function c(u,f,m){m!==0&&(s.drawElementsInstanced(i,f,r,u*a,m),e.update(f,i,m))}function h(u,f,m){if(m===0)return;t.get("WEBGL_multi_draw").multiDrawElementsWEBGL(i,f,0,r,u,0,m);let x=0;for(let d=0;d<m;d++)x+=f[d];e.update(x,i,1)}this.setMode=n,this.setIndex=o,this.render=l,this.renderInstances=c,this.renderMultiDraw=h}function O0(s){let t={geometries:0,textures:0},e={frame:0,calls:0,triangles:0,points:0,lines:0};function i(r,a,o){switch(e.calls++,a){case s.TRIANGLES:e.triangles+=o*(r/3);break;case s.LINES:e.lines+=o*(r/2);break;case s.LINE_STRIP:e.lines+=o*(r-1);break;case s.LINE_LOOP:e.lines+=o*r;break;case s.POINTS:e.points+=o*r;break;default:Wt("WebGLInfo: Unknown draw mode:",a);break}}function n(){e.calls=0,e.triangles=0,e.points=0,e.lines=0}return{memory:t,render:e,programs:null,autoReset:!0,reset:n,update:i}}function B0(s,t,e){let i=new WeakMap,n=new Me;function r(a,o,l){let c=a.morphTargetInfluences,h=o.morphAttributes.position||o.morphAttributes.normal||o.morphAttributes.color,u=h!==void 0?h.length:0,f=i.get(o);if(f===void 0||f.count!==u){let R=function(){_.dispose(),i.delete(o),o.removeEventListener("dispose",R)};f!==void 0&&f.texture.dispose();let m=o.morphAttributes.position!==void 0,g=o.morphAttributes.normal!==void 0,x=o.morphAttributes.color!==void 0,d=o.morphAttributes.position||[],p=o.morphAttributes.normal||[],y=o.morphAttributes.color||[],v=0;m===!0&&(v=1),g===!0&&(v=2),x===!0&&(v=3);let S=o.attributes.position.count*v,A=1;S>t.maxTextureSize&&(A=Math.ceil(S/t.maxTextureSize),S=t.maxTextureSize);let b=new Float32Array(S*A*4*u),_=new Ks(b,S,A,u);_.type=Si,_.needsUpdate=!0;let M=v*4;for(let T=0;T<u;T++){let P=d[T],D=p[T],L=y[T],U=S*A*4*T;for(let O=0;O<P.count;O++){let V=O*M;m===!0&&(n.fromBufferAttribute(P,O),b[U+V+0]=n.x,b[U+V+1]=n.y,b[U+V+2]=n.z,b[U+V+3]=0),g===!0&&(n.fromBufferAttribute(D,O),b[U+V+4]=n.x,b[U+V+5]=n.y,b[U+V+6]=n.z,b[U+V+7]=0),x===!0&&(n.fromBufferAttribute(L,O),b[U+V+8]=n.x,b[U+V+9]=n.y,b[U+V+10]=n.z,b[U+V+11]=L.itemSize===4?n.w:1)}}f={count:u,texture:_,size:new le(S,A)},i.set(o,f),o.addEventListener("dispose",R)}if(a.isInstancedMesh===!0&&a.morphTexture!==null)l.getUniforms().setValue(s,"morphTexture",a.morphTexture,e);else{let m=0;for(let x=0;x<c.length;x++)m+=c[x];let g=o.morphTargetsRelative?1:1-m;l.getUniforms().setValue(s,"morphTargetBaseInfluence",g),l.getUniforms().setValue(s,"morphTargetInfluences",c)}l.getUniforms().setValue(s,"morphTargetsTexture",f.texture,e),l.getUniforms().setValue(s,"morphTargetsTextureSize",f.size)}return{update:r}}function k0(s,t,e,i,n){let r=new WeakMap;function a(c){let h=n.render.frame,u=c.geometry,f=t.get(c,u);if(r.get(f)!==h&&(t.update(f),r.set(f,h)),c.isInstancedMesh&&(c.hasEventListener("dispose",l)===!1&&c.addEventListener("dispose",l),r.get(c)!==h&&(e.update(c.instanceMatrix,s.ARRAY_BUFFER),c.instanceColor!==null&&e.update(c.instanceColor,s.ARRAY_BUFFER),r.set(c,h))),c.isSkinnedMesh){let m=c.skeleton;r.get(m)!==h&&(m.update(),r.set(m,h))}return f}function o(){r=new WeakMap}function l(c){let h=c.target;h.removeEventListener("dispose",l),i.releaseStatesOfObject(h),e.remove(h.instanceMatrix),h.instanceColor!==null&&e.remove(h.instanceColor)}return{update:a,dispose:o}}var z0={[Dl]:"LINEAR_TONE_MAPPING",[Ul]:"REINHARD_TONE_MAPPING",[Fl]:"CINEON_TONE_MAPPING",[Ol]:"ACES_FILMIC_TONE_MAPPING",[kl]:"AGX_TONE_MAPPING",[zl]:"NEUTRAL_TONE_MAPPING",[Bl]:"CUSTOM_TONE_MAPPING"};function G0(s,t,e,i,n,r){let a=new $e(t,e,{type:s,depthBuffer:n,stencilBuffer:r,samples:i?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1}),o=null,l=null,c=null,h=new Le;h.setAttribute("position",new yi([-1,3,0,-1,-1,0,3,-1,0],3)),h.setAttribute("uv",new yi([0,2,0,0,2,0],2));let u=new _a({uniforms:{tDiffuse:{value:null}},vertexShader:`
			precision highp float;

			uniform mat4 modelViewMatrix;
			uniform mat4 projectionMatrix;

			attribute vec3 position;
			attribute vec2 uv;

			varying vec2 vUv;

			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			}`,fragmentShader:`
			precision highp float;

			uniform sampler2D tDiffuse;

			varying vec2 vUv;

			#include <tonemapping_pars_fragment>
			#include <colorspace_pars_fragment>

			void main() {
				gl_FragColor = texture2D( tDiffuse, vUv );

				#ifdef LINEAR_TONE_MAPPING
					gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );
				#elif defined( REINHARD_TONE_MAPPING )
					gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );
				#elif defined( CINEON_TONE_MAPPING )
					gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );
				#elif defined( ACES_FILMIC_TONE_MAPPING )
					gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );
				#elif defined( AGX_TONE_MAPPING )
					gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );
				#elif defined( NEUTRAL_TONE_MAPPING )
					gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );
				#elif defined( CUSTOM_TONE_MAPPING )
					gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );
				#endif

				#ifdef SRGB_TRANSFER
					gl_FragColor = sRGBTransferOETF( gl_FragColor );
				#endif
			}`,depthTest:!1,depthWrite:!1}),f=new be(h,u),m=new zn(-1,1,1,-1,0,1),g=null,x=null,d=!1,p,y=null,v=[],S=!1,A=performance.now();this.setSize=function(b,_){a.setSize(b,_),o!==null&&o.setSize(b,_),l!==null&&l.setSize(b,_);for(let M=0;M<v.length;M++){let R=v[M];R.setSize&&R.setSize(b,_)}},this.setEffects=function(b){v=b,S=v.length>0&&v[0].isRenderPass===!0;let _=a.width,M=a.height;v.length>0&&o===null&&(o=new $e(_,M,{type:Di,depthBuffer:!1,stencilBuffer:!1}),l=new $e(_,M,{type:Di,depthBuffer:!1,stencilBuffer:!1}));let R=n===!0&&v.some(T=>T.needsDepthTexture===!0);R!==(a.depthTexture!==null)&&(R===!0&&c===null&&(c=new Li(_,M),r===!0&&(c.format=Zi,c.type=qn)),a.dispose(),a.depthTexture=R?c:null,a.resolveDepthBuffer=R,a.storeMultisampledDepthBuffer=R);for(let T=0;T<v.length;T++){let P=v[T];P.setSize&&P.setSize(_,M),R&&P.needsDepthTexture===!0&&P.setDepthTexture&&P.setDepthTexture(c)}},this.begin=function(b,_){if(d||b.toneMapping===Yi&&v.length===0)return!1;if(y=_,_!==null){let M=_.width,R=_.height;(a.width!==M||a.height!==R)&&this.setSize(M,R)}return S===!1&&b.setRenderTarget(a),p=b.toneMapping,b.toneMapping=Yi,!0},this.hasRenderPass=function(){return S},this.end=function(b){b.toneMapping=p,d=!0;let _=performance.now(),M=(_-A)/1e3;A=_;let R=a,T=o;for(let P=0;P<v.length;P++){let D=v[P];D.enabled!==!1&&(D.render(b,T,R,M),D.needsSwap!==!1&&(R=T,T=T===o?l:o))}if(g!==b.outputColorSpace||x!==b.toneMapping){g=b.outputColorSpace,x=b.toneMapping,u.defines={},re.getTransfer(g)===Se&&(u.defines.SRGB_TRANSFER="");let P=z0[x];P&&(u.defines[P]=""),u.needsUpdate=!0}u.uniforms.tDiffuse.value=R.texture,b.setRenderTarget(y),b.render(f,m),y=null,d=!1},this.isCompositing=function(){return d},this.dispose=function(){a.dispose(),o!==null&&o.dispose(),l!==null&&l.dispose(),c!==null&&c.dispose(),h.dispose(),u.dispose()}}var Ou=new li,Bu=new Li(1,1),ku=new er(1),zu=new Ks,Gu=new da,Hu=new tr,gu=[],xu=[],_u=new Float32Array(16),vu=new Float32Array(9),yu=new Float32Array(4);function Ps(s,t,e){let i=s[0];if(i<=0||i>0)return s;let n=t*e,r=gu[n];if(r===void 0&&(r=new Float32Array(n),gu[n]=r),t!==0){i.toArray(r,0);for(let a=1,o=0;a!==t;++a)o+=e,s[a].toArray(r,o)}return r}function He(s,t){if(s.length!==t.length)return!1;for(let e=0,i=s.length;e<i;e++)if(s[e]!==t[e])return!1;return!0}function Ve(s,t){for(let e=0,i=t.length;e<i;e++)s[e]=t[e]}function Ao(s,t){let e=xu[t];e===void 0&&(e=new Int32Array(t),xu[t]=e);for(let i=0;i!==t;++i)e[i]=s.allocateTextureUnit();return e}function H0(s,t){let e=this.cache;e[0]!==t&&(s.uniform1f(this.addr,t),e[0]=t)}function V0(s,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(s.uniform2f(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(He(e,t))return;s.uniform2fv(this.addr,t),Ve(e,t)}}function W0(s,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(s.uniform3f(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else if(t.r!==void 0)(e[0]!==t.r||e[1]!==t.g||e[2]!==t.b)&&(s.uniform3f(this.addr,t.r,t.g,t.b),e[0]=t.r,e[1]=t.g,e[2]=t.b);else{if(He(e,t))return;s.uniform3fv(this.addr,t),Ve(e,t)}}function q0(s,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(s.uniform4f(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(He(e,t))return;s.uniform4fv(this.addr,t),Ve(e,t)}}function X0(s,t){let e=this.cache,i=t.elements;if(i===void 0){if(He(e,t))return;s.uniformMatrix2fv(this.addr,!1,t),Ve(e,t)}else{if(He(e,i))return;yu.set(i),s.uniformMatrix2fv(this.addr,!1,yu),Ve(e,i)}}function Y0(s,t){let e=this.cache,i=t.elements;if(i===void 0){if(He(e,t))return;s.uniformMatrix3fv(this.addr,!1,t),Ve(e,t)}else{if(He(e,i))return;vu.set(i),s.uniformMatrix3fv(this.addr,!1,vu),Ve(e,i)}}function Z0(s,t){let e=this.cache,i=t.elements;if(i===void 0){if(He(e,t))return;s.uniformMatrix4fv(this.addr,!1,t),Ve(e,t)}else{if(He(e,i))return;_u.set(i),s.uniformMatrix4fv(this.addr,!1,_u),Ve(e,i)}}function K0(s,t){let e=this.cache;t=Number(t),e[0]!==t&&(s.uniform1i(this.addr,t),e[0]=t)}function J0(s,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(s.uniform2i(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(He(e,t))return;s.uniform2iv(this.addr,t),Ve(e,t)}}function $0(s,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(s.uniform3i(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else{if(He(e,t))return;s.uniform3iv(this.addr,t),Ve(e,t)}}function j0(s,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(s.uniform4i(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(He(e,t))return;s.uniform4iv(this.addr,t),Ve(e,t)}}function Q0(s,t){let e=this.cache;e[0]!==t&&(s.uniform1ui(this.addr,t),e[0]=t)}function tg(s,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(s.uniform2ui(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(He(e,t))return;s.uniform2uiv(this.addr,t),Ve(e,t)}}function eg(s,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(s.uniform3ui(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else{if(He(e,t))return;s.uniform3uiv(this.addr,t),Ve(e,t)}}function ig(s,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(s.uniform4ui(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(He(e,t))return;s.uniform4uiv(this.addr,t),Ve(e,t)}}function Eo(s){return s.version===0&&(s.compareFunction=Ql,s.needsUpdate=!0),s}function ng(s,t,e){let i=this.cache,n=e.allocateTextureUnit();i[0]!==n&&(s.uniform1i(this.addr,n),i[0]=n);let r;this.type===s.SAMPLER_2D_SHADOW?r=Eo(Bu):r=Ou,e.setTexture2D(t||r,n)}function sg(s,t,e){let i=this.cache,n=e.allocateTextureUnit();i[0]!==n&&(s.uniform1i(this.addr,n),i[0]=n),e.setTexture3D(t||Gu,n)}function rg(s,t,e){let i=this.cache,n=e.allocateTextureUnit();i[0]!==n&&(s.uniform1i(this.addr,n),i[0]=n);let r;this.type===s.SAMPLER_CUBE_SHADOW?r=Eo(ku):r=Hu,e.setTextureCube(t||r,n)}function ag(s,t,e){let i=this.cache,n=e.allocateTextureUnit();i[0]!==n&&(s.uniform1i(this.addr,n),i[0]=n),e.setTexture2DArray(t||zu,n)}function og(s){switch(s){case 5126:return H0;case 35664:return V0;case 35665:return W0;case 35666:return q0;case 35674:return X0;case 35675:return Y0;case 35676:return Z0;case 5124:case 35670:return K0;case 35667:case 35671:return J0;case 35668:case 35672:return $0;case 35669:case 35673:return j0;case 5125:return Q0;case 36294:return tg;case 36295:return eg;case 36296:return ig;case 35678:case 36198:case 36298:case 36306:case 35682:return ng;case 35679:case 36299:case 36307:return sg;case 35680:case 36300:case 36308:case 36293:return rg;case 36289:case 36303:case 36311:case 36292:return ag}}function lg(s,t){s.uniform1fv(this.addr,t)}function cg(s,t){let e=Ps(t,this.size,2);s.uniform2fv(this.addr,e)}function hg(s,t){let e=Ps(t,this.size,3);s.uniform3fv(this.addr,e)}function ug(s,t){let e=Ps(t,this.size,4);s.uniform4fv(this.addr,e)}function fg(s,t){let e=Ps(t,this.size,4);s.uniformMatrix2fv(this.addr,!1,e)}function dg(s,t){let e=Ps(t,this.size,9);s.uniformMatrix3fv(this.addr,!1,e)}function pg(s,t){let e=Ps(t,this.size,16);s.uniformMatrix4fv(this.addr,!1,e)}function mg(s,t){s.uniform1iv(this.addr,t)}function gg(s,t){s.uniform2iv(this.addr,t)}function xg(s,t){s.uniform3iv(this.addr,t)}function _g(s,t){s.uniform4iv(this.addr,t)}function vg(s,t){s.uniform1uiv(this.addr,t)}function yg(s,t){s.uniform2uiv(this.addr,t)}function Mg(s,t){s.uniform3uiv(this.addr,t)}function Sg(s,t){s.uniform4uiv(this.addr,t)}function bg(s,t,e){let i=this.cache,n=t.length,r=Ao(e,n);He(i,r)||(s.uniform1iv(this.addr,r),Ve(i,r));let a;this.type===s.SAMPLER_2D_SHADOW?a=Eo(Bu):a=Ou;for(let o=0;o!==n;++o)e.setTexture2D(t[o]||a,r[o])}function wg(s,t,e){let i=this.cache,n=t.length,r=Ao(e,n);He(i,r)||(s.uniform1iv(this.addr,r),Ve(i,r));for(let a=0;a!==n;++a)e.setTexture3D(t[a]||Gu,r[a])}function Ag(s,t,e){let i=this.cache,n=t.length,r=Ao(e,n);He(i,r)||(s.uniform1iv(this.addr,r),Ve(i,r));let a;this.type===s.SAMPLER_CUBE_SHADOW?a=Eo(ku):a=Hu;for(let o=0;o!==n;++o)e.setTextureCube(t[o]||a,r[o])}function Eg(s,t,e){let i=this.cache,n=t.length,r=Ao(e,n);He(i,r)||(s.uniform1iv(this.addr,r),Ve(i,r));for(let a=0;a!==n;++a)e.setTexture2DArray(t[a]||zu,r[a])}function Tg(s){switch(s){case 5126:return lg;case 35664:return cg;case 35665:return hg;case 35666:return ug;case 35674:return fg;case 35675:return dg;case 35676:return pg;case 5124:case 35670:return mg;case 35667:case 35671:return gg;case 35668:case 35672:return xg;case 35669:case 35673:return _g;case 5125:return vg;case 36294:return yg;case 36295:return Mg;case 36296:return Sg;case 35678:case 36198:case 36298:case 36306:case 35682:return bg;case 35679:case 36299:case 36307:return wg;case 35680:case 36300:case 36308:case 36293:return Ag;case 36289:case 36303:case 36311:case 36292:return Eg}}var dc=class{constructor(t,e,i){this.id=t,this.addr=i,this.cache=[],this.type=e.type,this.setValue=og(e.type)}},pc=class{constructor(t,e,i){this.id=t,this.addr=i,this.cache=[],this.type=e.type,this.size=e.size,this.setValue=Tg(e.type)}},mc=class{constructor(t){this.id=t,this.seq=[],this.map={}}setValue(t,e,i){let n=this.seq;for(let r=0,a=n.length;r!==a;++r){let o=n[r];o.setValue(t,e[o.id],i)}}},hc=/(\w+)(\])?(\[|\.)?/g;function Mu(s,t){s.seq.push(t),s.map[t.id]=t}function Rg(s,t,e){let i=s.name,n=i.length;for(hc.lastIndex=0;;){let r=hc.exec(i),a=hc.lastIndex,o=r[1],l=r[2]==="]",c=r[3];if(l&&(o=o|0),c===void 0||c==="["&&a+2===n){Mu(e,c===void 0?new dc(o,s,t):new pc(o,s,t));break}else{let u=e.map[o];u===void 0&&(u=new mc(o),Mu(e,u)),e=u}}}var Cs=class{constructor(t,e){this.seq=[],this.map={};let i=t.getProgramParameter(e,t.ACTIVE_UNIFORMS);for(let a=0;a<i;++a){let o=t.getActiveUniform(e,a),l=t.getUniformLocation(e,o.name);Rg(o,l,this)}let n=[],r=[];for(let a of this.seq)a.type===t.SAMPLER_2D_SHADOW||a.type===t.SAMPLER_CUBE_SHADOW||a.type===t.SAMPLER_2D_ARRAY_SHADOW?n.push(a):r.push(a);n.length>0&&(this.seq=n.concat(r))}setValue(t,e,i,n){let r=this.map[e];r!==void 0&&r.setValue(t,i,n)}setOptional(t,e,i){let n=e[i];n!==void 0&&this.setValue(t,i,n)}static upload(t,e,i,n){for(let r=0,a=e.length;r!==a;++r){let o=e[r],l=i[o.id];l.needsUpdate!==!1&&o.setValue(t,l.value,n)}}static seqWithValue(t,e){let i=[];for(let n=0,r=t.length;n!==r;++n){let a=t[n];a.id in e&&i.push(a)}return i}};function Su(s,t,e){let i=s.createShader(t);return s.shaderSource(i,e),s.compileShader(i),i}var Cg=37297,Ig=0;function Pg(s,t){let e=s.split(`
`),i=[],n=Math.max(t-6,0),r=Math.min(t+6,e.length);for(let a=n;a<r;a++){let o=a+1;i.push(`${o===t?">":" "} ${o}: ${e[a]}`)}return i.join(`
`)}var bu=new Yt;function Lg(s){re._getMatrix(bu,re.workingColorSpace,s);let t=`mat3( ${bu.elements.map(e=>e.toFixed(4))} )`;switch(re.getTransfer(s)){case qs:return[t,"LinearTransferOETF"];case Se:return[t,"sRGBTransferOETF"];default:return Xt("WebGLProgram: Unsupported color space: ",s),[t,"LinearTransferOETF"]}}function wu(s,t,e){let i=s.getShaderParameter(t,s.COMPILE_STATUS),r=(s.getShaderInfoLog(t)||"").trim();if(i&&r==="")return"";let a=/ERROR: 0:(\d+)/.exec(r);if(a){let o=parseInt(a[1]);return e.toUpperCase()+`

`+r+`

`+Pg(s.getShaderSource(t),o)}else return r}function Ng(s,t){let e=Lg(t);return[`vec4 ${s}( vec4 value ) {`,`	return ${e[1]}( vec4( ${e[0]} * value.rgb, value.a ) );`,"}"].join(`
`)}var Dg={[Dl]:"Linear",[Ul]:"Reinhard",[Fl]:"Cineon",[Ol]:"ACESFilmic",[kl]:"AgX",[zl]:"Neutral",[Bl]:"Custom"};function Ug(s,t){let e=Dg[t];return e===void 0?(Xt("WebGLProgram: Unsupported toneMapping:",t),"vec3 "+s+"( vec3 color ) { return LinearToneMapping( color ); }"):"vec3 "+s+"( vec3 color ) { return "+e+"ToneMapping( color ); }"}var yo=new z;function Fg(){re.getLuminanceCoefficients(yo);let s=yo.x.toFixed(4),t=yo.y.toFixed(4),e=yo.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${s}, ${t}, ${e} );`,"	return dot( weights, rgb );","}"].join(`
`)}function Og(s){return[s.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",s.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(xr).join(`
`)}function Bg(s){let t=[];for(let e in s){let i=s[e];i!==!1&&t.push("#define "+e+" "+i)}return t.join(`
`)}function kg(s,t){let e={},i=s.getProgramParameter(t,s.ACTIVE_ATTRIBUTES);for(let n=0;n<i;n++){let r=s.getActiveAttrib(t,n),a=r.name,o=1;r.type===s.FLOAT_MAT2&&(o=2),r.type===s.FLOAT_MAT3&&(o=3),r.type===s.FLOAT_MAT4&&(o=4),e[a]={type:r.type,location:s.getAttribLocation(t,a),locationSize:o}}return e}function xr(s){return s!==""}function Au(s,t){let e=t.numSpotLightShadows+t.numSpotLightMaps-t.numSpotLightShadowsWithMaps;return s.replace(/NUM_SUN_LIGHTS/g,t.numSunLights).replace(/NUM_DIR_LIGHTS/g,t.numDirLights).replace(/NUM_SPOT_LIGHTS/g,t.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,t.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,e).replace(/NUM_RECT_AREA_LIGHTS/g,t.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,t.numPointLights).replace(/NUM_HEMI_LIGHTS/g,t.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,t.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,t.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,t.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,t.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,t.numPointLightShadows).replace(/NUM_LIGHT_PROBE_GRIDS/g,t.numLightProbeGrids)}function Eu(s,t){return s.replace(/NUM_CLIPPING_PLANES/g,t.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,t.numClippingPlanes-t.numClipIntersection)}var zg=/^[ \t]*#include +<([\w\d./]+)>/gm;function gc(s){return s.replace(zg,Gg)}function Gg(s,t){let e=ie[t];if(e===void 0)throw new Error("THREE.WebGLProgram: Can not resolve #include <"+t+">");return gc(e)}var Hg=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function Tu(s){return s.replace(Hg,Vg)}function Vg(s,t,e,i){let n="";for(let r=parseInt(t);r<parseInt(e);r++)n+=i.replace(/\[\s*i\s*\]/g,"[ "+r+" ]").replace(/UNROLLED_LOOP_INDEX/g,r);return n}function Ru(s){let t=`precision ${s.precision} float;
	precision ${s.precision} int;
	precision ${s.precision} sampler2D;
	precision ${s.precision} samplerCube;
	precision ${s.precision} sampler3D;
	precision ${s.precision} sampler2DArray;
	precision ${s.precision} sampler2DShadow;
	precision ${s.precision} samplerCubeShadow;
	precision ${s.precision} sampler2DArrayShadow;
	precision ${s.precision} isampler2D;
	precision ${s.precision} isampler3D;
	precision ${s.precision} isamplerCube;
	precision ${s.precision} isampler2DArray;
	precision ${s.precision} usampler2D;
	precision ${s.precision} usampler3D;
	precision ${s.precision} usamplerCube;
	precision ${s.precision} usampler2DArray;
	`;return s.precision==="highp"?t+=`
#define HIGH_PRECISION`:s.precision==="mediump"?t+=`
#define MEDIUM_PRECISION`:s.precision==="lowp"&&(t+=`
#define LOW_PRECISION`),t}var Wg={[ar]:"SHADOWMAP_TYPE_PCF",[As]:"SHADOWMAP_TYPE_VSM"};function qg(s){return Wg[s.shadowMapType]||"SHADOWMAP_TYPE_BASIC"}var Xg={[bn]:"ENVMAP_MODE_REFRACTION"};function Yg(s){return s.envMap===!1?"ENVMAP_MODE_REFLECTION":Xg[s.envMapMode]||"ENVMAP_MODE_REFLECTION"}var Zg={[Nl]:"ENVMAP_BLENDING_MULTIPLY",[qh]:"ENVMAP_BLENDING_MIX",[Xh]:"ENVMAP_BLENDING_ADD"};function Kg(s){return s.envMap===!1?"ENVMAP_BLENDING_NONE":Zg[s.combine]||"ENVMAP_BLENDING_NONE"}function Jg(s,t,e,i){let n=s.getContext(),r=e.defines,a=e.vertexShader,o=e.fragmentShader,l=qg(e),c=e.envMapPMREM===!0?"ENVMAP_TYPE_PMREM":"ENVMAP_TYPE_CUBE",h=Yg(e),u=Kg(e),f=Og(e),m=Bg(r),g=n.createProgram(),x,d,p=e.glslVersion?"#version "+e.glslVersion+`
`:"";e.isRawShaderMaterial?(x=["#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,m].filter(xr).join(`
`),x.length>0&&(x+=`
`),d=["#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,m].filter(xr).join(`
`),d.length>0&&(d+=`
`)):(x=[Ru(e),"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,m,e.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",e.batching?"#define USE_BATCHING":"",e.batchingColor?"#define USE_BATCHING_COLOR":"",e.instancing?"#define USE_INSTANCING":"",e.instancingColor?"#define USE_INSTANCING_COLOR":"",e.instancingMorph?"#define USE_INSTANCING_MORPH":"",e.useFog&&e.fog?"#define USE_FOG":"",e.useFog&&e.fogExp2?"#define FOG_EXP2":"",e.map?"#define USE_MAP":"",e.envMap?"#define USE_ENVMAP":"",e.envMap?"#define "+h:"",e.lightMap?"#define USE_LIGHTMAP":"",e.aoMap?"#define USE_AOMAP":"",e.bumpMap?"#define USE_BUMPMAP":"",e.normalMap?"#define USE_NORMALMAP":"",e.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",e.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",e.displacementMap?"#define USE_DISPLACEMENTMAP":"",e.emissiveMap?"#define USE_EMISSIVEMAP":"",e.anisotropy?"#define USE_ANISOTROPY":"",e.anisotropyMap?"#define USE_ANISOTROPYMAP":"",e.clearcoatMap?"#define USE_CLEARCOATMAP":"",e.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",e.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",e.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",e.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",e.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",e.specularMap?"#define USE_SPECULARMAP":"",e.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",e.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",e.roughnessMap?"#define USE_ROUGHNESSMAP":"",e.metalnessMap?"#define USE_METALNESSMAP":"",e.alphaMap?"#define USE_ALPHAMAP":"",e.alphaHash?"#define USE_ALPHAHASH":"",e.transmission?"#define USE_TRANSMISSION":"",e.transmissionMap?"#define USE_TRANSMISSIONMAP":"",e.thicknessMap?"#define USE_THICKNESSMAP":"",e.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",e.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",e.mapUv?"#define MAP_UV "+e.mapUv:"",e.alphaMapUv?"#define ALPHAMAP_UV "+e.alphaMapUv:"",e.lightMapUv?"#define LIGHTMAP_UV "+e.lightMapUv:"",e.aoMapUv?"#define AOMAP_UV "+e.aoMapUv:"",e.emissiveMapUv?"#define EMISSIVEMAP_UV "+e.emissiveMapUv:"",e.bumpMapUv?"#define BUMPMAP_UV "+e.bumpMapUv:"",e.normalMapUv?"#define NORMALMAP_UV "+e.normalMapUv:"",e.displacementMapUv?"#define DISPLACEMENTMAP_UV "+e.displacementMapUv:"",e.metalnessMapUv?"#define METALNESSMAP_UV "+e.metalnessMapUv:"",e.roughnessMapUv?"#define ROUGHNESSMAP_UV "+e.roughnessMapUv:"",e.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+e.anisotropyMapUv:"",e.clearcoatMapUv?"#define CLEARCOATMAP_UV "+e.clearcoatMapUv:"",e.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+e.clearcoatNormalMapUv:"",e.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+e.clearcoatRoughnessMapUv:"",e.diffuseRoughnessMapUv?"#define DIFFUSE_ROUGHNESSMAP_UV "+e.diffuseRoughnessMapUv:"",e.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+e.iridescenceMapUv:"",e.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+e.iridescenceThicknessMapUv:"",e.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+e.sheenColorMapUv:"",e.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+e.sheenRoughnessMapUv:"",e.specularMapUv?"#define SPECULARMAP_UV "+e.specularMapUv:"",e.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+e.specularColorMapUv:"",e.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+e.specularIntensityMapUv:"",e.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+e.transmissionMapUv:"",e.thicknessMapUv?"#define THICKNESSMAP_UV "+e.thicknessMapUv:"",e.vertexTangents&&e.flatShading===!1?"#define USE_TANGENT":"",e.vertexNormals?"#define HAS_NORMAL":"",e.vertexColors?"#define USE_COLOR":"",e.vertexAlphas?"#define USE_COLOR_ALPHA":"",e.vertexUv1s?"#define USE_UV1":"",e.vertexUv2s?"#define USE_UV2":"",e.vertexUv3s?"#define USE_UV3":"",e.pointsUvs?"#define USE_POINTS_UV":"",e.flatShading?"#define FLAT_SHADED":"",e.skinning?"#define USE_SKINNING":"",e.morphTargets?"#define USE_MORPHTARGETS":"",e.morphNormals&&e.flatShading===!1?"#define USE_MORPHNORMALS":"",e.morphColors?"#define USE_MORPHCOLORS":"",e.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+e.morphTextureStride:"",e.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+e.morphTargetsCount:"",e.doubleSided?"#define DOUBLE_SIDED":"",e.flipSided?"#define FLIP_SIDED":"",e.shadowMapEnabled?"#define USE_SHADOWMAP":"",e.shadowMapEnabled?"#define "+l:"",e.sizeAttenuation?"#define USE_SIZEATTENUATION":"",e.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",e.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(xr).join(`
`),d=[Ru(e),"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,m,e.useFog&&e.fog?"#define USE_FOG":"",e.useFog&&e.fogExp2?"#define FOG_EXP2":"",e.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",e.map?"#define USE_MAP":"",e.matcap?"#define USE_MATCAP":"",e.envMap?"#define USE_ENVMAP":"",e.envMap?"#define "+c:"",e.envMap?"#define "+h:"",e.envMap?"#define "+u:"",e.envMapPMREM?"#define ENVMAP_MAX_LOD "+e.envMapMaxLod+".0":"",e.envMapPMREM?"#define ENVMAP_SIZE "+e.envMapSize+".0":"",e.lightMap?"#define USE_LIGHTMAP":"",e.aoMap?"#define USE_AOMAP":"",e.bumpMap?"#define USE_BUMPMAP":"",e.normalMap?"#define USE_NORMALMAP":"",e.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",e.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",e.packedNormalMap?"#define USE_PACKED_NORMALMAP":"",e.emissiveMap?"#define USE_EMISSIVEMAP":"",e.anisotropy?"#define USE_ANISOTROPY":"",e.anisotropyMap?"#define USE_ANISOTROPYMAP":"",e.clearcoat?"#define USE_CLEARCOAT":"",e.clearcoatMap?"#define USE_CLEARCOATMAP":"",e.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",e.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",e.diffuseRoughness?"#define USE_DIFFUSE_ROUGHNESS":"",e.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",e.dispersion?"#define USE_DISPERSION":"",e.retroreflection?"#define USE_RETROREFLECTION":"",e.iridescence?"#define USE_IRIDESCENCE":"",e.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",e.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",e.specularMap?"#define USE_SPECULARMAP":"",e.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",e.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",e.roughnessMap?"#define USE_ROUGHNESSMAP":"",e.metalnessMap?"#define USE_METALNESSMAP":"",e.alphaMap?"#define USE_ALPHAMAP":"",e.alphaTest?"#define USE_ALPHATEST":"",e.alphaHash?"#define USE_ALPHAHASH":"",e.sheen?"#define USE_SHEEN":"",e.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",e.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",e.transmission?"#define USE_TRANSMISSION":"",e.transmissionMap?"#define USE_TRANSMISSIONMAP":"",e.thicknessMap?"#define USE_THICKNESSMAP":"",e.vertexTangents&&e.flatShading===!1?"#define USE_TANGENT":"",e.vertexColors||e.instancingColor?"#define USE_COLOR":"",e.vertexAlphas||e.batchingColor?"#define USE_COLOR_ALPHA":"",e.vertexUv1s?"#define USE_UV1":"",e.vertexUv2s?"#define USE_UV2":"",e.vertexUv3s?"#define USE_UV3":"",e.pointsUvs?"#define USE_POINTS_UV":"",e.gradientMap?"#define USE_GRADIENTMAP":"",e.flatShading?"#define FLAT_SHADED":"",e.doubleSided?"#define DOUBLE_SIDED":"",e.flipSided?"#define FLIP_SIDED":"",e.shadowMapEnabled?"#define USE_SHADOWMAP":"",e.shadowMapEnabled?"#define "+l:"",e.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",e.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",e.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",e.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",e.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",e.toneMapping!==Yi?"#define TONE_MAPPING":"",e.toneMapping!==Yi?ie.tonemapping_pars_fragment:"",e.toneMapping!==Yi?Ug("toneMapping",e.toneMapping):"",e.dithering?"#define DITHERING":"",e.opaque?"#define OPAQUE":"",ie.colorspace_pars_fragment,Ng("linearToOutputTexel",e.outputColorSpace),Fg(),e.useDepthPacking?"#define DEPTH_PACKING "+e.depthPacking:"",`
`].filter(xr).join(`
`)),a=gc(a),a=Au(a,e),a=Eu(a,e),o=gc(o),o=Au(o,e),o=Eu(o,e),a=Tu(a),o=Tu(o),e.isRawShaderMaterial!==!0&&(p=`#version 300 es
`,x=[f,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+x,d=["#define varying in",e.glslVersion===mr?"":"layout(location = 0) out highp vec4 pc_fragColor;",e.glslVersion===mr?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+d);let y=p+x+a,v=p+d+o,S=Su(n,n.VERTEX_SHADER,y),A=Su(n,n.FRAGMENT_SHADER,v);n.attachShader(g,S),n.attachShader(g,A),e.index0AttributeName!==void 0?n.bindAttribLocation(g,0,e.index0AttributeName):e.hasPositionAttribute===!0&&n.bindAttribLocation(g,0,"position"),n.linkProgram(g);function b(T){if(s.debug.checkShaderErrors){let P=n.getProgramInfoLog(g)||"",D=n.getShaderInfoLog(S)||"",L=n.getShaderInfoLog(A)||"",U=P.trim(),O=D.trim(),V=L.trim(),B=!0,j=!0;if(n.getProgramParameter(g,n.LINK_STATUS)===!1)if(B=!1,typeof s.debug.onShaderError=="function")s.debug.onShaderError(n,g,S,A);else{let X=wu(n,S,"vertex"),$=wu(n,A,"fragment");Wt("WebGLProgram: Shader Error "+n.getError()+" - VALIDATE_STATUS "+n.getProgramParameter(g,n.VALIDATE_STATUS)+`

Material Name: `+T.name+`
Material Type: `+T.type+`

Program Info Log: `+U+`
`+X+`
`+$)}else U!==""?Xt("WebGLProgram: Program Info Log:",U):(O===""||V==="")&&(j=!1);j&&(T.diagnostics={runnable:B,programLog:U,vertexShader:{log:O,prefix:x},fragmentShader:{log:V,prefix:d}})}n.deleteShader(S),n.deleteShader(A),_=new Cs(n,g),M=kg(n,g)}let _;this.getUniforms=function(){return _===void 0&&b(this),_};let M;this.getAttributes=function(){return M===void 0&&b(this),M};let R=e.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return R===!1&&(R=n.getProgramParameter(g,Cg)),R},this.destroy=function(){i.releaseStatesOfProgram(this),n.deleteProgram(g),this.program=void 0},this.type=e.shaderType,this.name=e.shaderName,this.id=Ig++,this.cacheKey=t,this.usedTimes=1,this.program=g,this.vertexShader=S,this.fragmentShader=A,this}var $g=0,xc=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(t,e,i){let n=this._getShaderCacheForMaterial(t);return n.has(e)===!1&&(n.add(e),e.usedTimes++),n.has(i)===!1&&(n.add(i),i.usedTimes++),this}remove(t){let e=this.materialCache.get(t);for(let i of e)i.usedTimes--,i.usedTimes===0&&this.shaderCache.delete(i.code);return this.materialCache.delete(t),this}getVertexShaderStage(t){return this._getShaderStage(t.vertexShader)}getFragmentShaderStage(t){return this._getShaderStage(t.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(t){let e=this.materialCache,i=e.get(t);return i===void 0&&(i=new Set,e.set(t,i)),i}_getShaderStage(t){let e=this.shaderCache,i=e.get(t);return i===void 0&&(i=new _c(t),e.set(t,i)),i}},_c=class{constructor(t){this.id=$g++,this.code=t,this.usedTimes=0}};function jg(s){return s===wn||s===dr||s===pr}function Qg(s,t,e,i,n,r){let a=new Js,o=new xc,l=new Set,c=[],h=new Map,u=i.logarithmicDepthBuffer,f={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distance",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function m(_){return l.add(_),_===0?"uv":`uv${_}`}function g(_,M,R,T,P,D){let L=T.fog,U=P.geometry,O=_.isMeshStandardMaterial||_.isMeshLambertMaterial||_.isMeshPhongMaterial?T.environment:null,V=_.isMeshStandardMaterial||_.isMeshLambertMaterial&&!_.envMap||_.isMeshPhongMaterial&&!_.envMap,B=t.get(_.envMap||O,V),j=f[_.type],X=i.precision;_.precision!==null&&(X=i.getMaxPrecision(_.precision),X!==_.precision&&Xt("WebGLProgram.getParameters:",_.precision,"not supported, using",X,"instead."));let $=U.morphAttributes.position||U.morphAttributes.normal||U.morphAttributes.color,gt=$!==void 0?$.length:0,Tt=0;U.morphAttributes.position!==void 0&&(Tt=1),U.morphAttributes.normal!==void 0&&(Tt=2),U.morphAttributes.color!==void 0&&(Tt=3);let Zt,Q,G,Y;if(j){let At=Ji[j];Zt=At.vertexShader,Q=At.fragmentShader}else{Zt=_.vertexShader,Q=_.fragmentShader;let At=o.getVertexShaderStage(_),ee=o.getFragmentShaderStage(_);o.update(_,At,ee),G=At.id,Y=ee.id}let rt=s.getRenderTarget(),et=s.state.buffers.depth.getReversed(),ct=P.isInstancedMesh===!0,Ot=P.isBatchedMesh===!0,bt=!!_.map,Gt=!!_.matcap,It=!!B,kt=It&&B.isPMREMTexture===!0,xe=!!_.aoMap,jt=!!_.lightMap,Re=!!_.bumpMap&&_.wireframe===!1,Kt=!!_.normalMap,de=!!_.displacementMap,ne=!!_.emissiveMap,oe=!!_.metalnessMap,we=!!_.roughnessMap,q=_.anisotropy>0,I=_.clearcoat>0,at=_.diffuseRoughness>0,xt=_.dispersion>0,Mt=_.retroreflectivity>0,it=_.iridescence>0,Lt=_.sheen>0,_t=_.transmission>0,Rt=q&&!!_.anisotropyMap,C=I&&!!_.clearcoatMap,w=I&&!!_.clearcoatNormalMap,k=I&&!!_.clearcoatRoughnessMap,ot=at&&!!_.diffuseRoughnessMap,nt=it&&!!_.iridescenceMap,ft=it&&!!_.iridescenceThicknessMap,pt=Lt&&!!_.sheenColorMap,J=Lt&&!!_.sheenRoughnessMap,K=!!_.specularMap,mt=!!_.specularColorMap,Nt=!!_.specularIntensityMap,N=_t&&!!_.transmissionMap,tt=_t&&!!_.thicknessMap,ht=!!_.gradientMap,dt=!!_.alphaMap,St=_.alphaTest>0,wt=!!_.alphaHash,Vt=!!_.extensions,ut=Yi;_.toneMapped&&(rt===null||rt.isXRRenderTarget===!0)&&(ut=s.toneMapping);let Qt=kt?B.isCompressedCubeTexture?B.image[0].mipmaps:B.mipmaps:null,Bt={shaderID:j,shaderType:_.type,shaderName:_.name,vertexShader:Zt,fragmentShader:Q,defines:_.defines,customVertexShaderID:G,customFragmentShaderID:Y,isRawShaderMaterial:_.isRawShaderMaterial===!0,glslVersion:_.glslVersion,precision:X,batching:Ot,batchingColor:Ot&&P._colorsTexture!==null,instancing:ct,instancingColor:ct&&P.instanceColor!==null,instancingMorph:ct&&P.morphTexture!==null,outputColorSpace:rt===null?s.outputColorSpace:rt.isXRRenderTarget===!0?rt.texture.colorSpace:re.workingColorSpace,alphaToCoverage:!!_.alphaToCoverage,map:bt,matcap:Gt,envMap:It,envMapMode:It&&B.mapping,envMapPMREM:kt,envMapMaxLod:kt?Qt.length-1:null,envMapSize:kt?Qt[0].width:null,aoMap:xe,lightMap:jt,bumpMap:Re,normalMap:Kt,displacementMap:de,emissiveMap:ne,normalMapObjectSpace:Kt&&_.normalMapType===Kh,normalMapTangentSpace:Kt&&_.normalMapType===Jl,packedNormalMap:Kt&&_.normalMapType===Jl&&jg(_.normalMap.format),metalnessMap:oe,roughnessMap:we,anisotropy:q,anisotropyMap:Rt,clearcoat:I,clearcoatMap:C,clearcoatNormalMap:w,clearcoatRoughnessMap:k,diffuseRoughness:at,diffuseRoughnessMap:ot,dispersion:xt,retroreflection:Mt,iridescence:it,iridescenceMap:nt,iridescenceThicknessMap:ft,sheen:Lt,sheenColorMap:pt,sheenRoughnessMap:J,specularMap:K,specularColorMap:mt,specularIntensityMap:Nt,transmission:_t,transmissionMap:N,thicknessMap:tt,gradientMap:ht,opaque:_.transparent===!1&&_.blending===Es&&_.alphaToCoverage===!1,alphaMap:dt,alphaTest:St,alphaHash:wt,combine:_.combine,mapUv:bt&&m(_.map.channel),aoMapUv:xe&&m(_.aoMap.channel),lightMapUv:jt&&m(_.lightMap.channel),bumpMapUv:Re&&m(_.bumpMap.channel),normalMapUv:Kt&&m(_.normalMap.channel),displacementMapUv:de&&m(_.displacementMap.channel),emissiveMapUv:ne&&m(_.emissiveMap.channel),metalnessMapUv:oe&&m(_.metalnessMap.channel),roughnessMapUv:we&&m(_.roughnessMap.channel),anisotropyMapUv:Rt&&m(_.anisotropyMap.channel),clearcoatMapUv:C&&m(_.clearcoatMap.channel),clearcoatNormalMapUv:w&&m(_.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:k&&m(_.clearcoatRoughnessMap.channel),diffuseRoughnessMapUv:ot&&m(_.diffuseRoughnessMap.channel),iridescenceMapUv:nt&&m(_.iridescenceMap.channel),iridescenceThicknessMapUv:ft&&m(_.iridescenceThicknessMap.channel),sheenColorMapUv:pt&&m(_.sheenColorMap.channel),sheenRoughnessMapUv:J&&m(_.sheenRoughnessMap.channel),specularMapUv:K&&m(_.specularMap.channel),specularColorMapUv:mt&&m(_.specularColorMap.channel),specularIntensityMapUv:Nt&&m(_.specularIntensityMap.channel),transmissionMapUv:N&&m(_.transmissionMap.channel),thicknessMapUv:tt&&m(_.thicknessMap.channel),alphaMapUv:dt&&m(_.alphaMap.channel),vertexTangents:!!U.attributes.tangent&&(Kt||q),vertexNormals:!!U.attributes.normal,vertexColors:_.vertexColors,vertexAlphas:_.vertexColors===!0&&!!U.attributes.color&&U.attributes.color.itemSize===4,pointsUvs:P.isPoints===!0&&!!U.attributes.uv&&(bt||dt),fog:!!L,useFog:_.fog===!0,fogExp2:!!L&&L.isFogExp2,flatShading:_.wireframe===!1&&(_.flatShading===!0||U.attributes.normal===void 0&&Kt===!1&&(_.isMeshLambertMaterial||_.isMeshPhongMaterial||_.isMeshStandardMaterial||_.isMeshPhysicalMaterial)),sizeAttenuation:_.sizeAttenuation===!0,logarithmicDepthBuffer:u,reversedDepthBuffer:et,skinning:P.isSkinnedMesh===!0,hasPositionAttribute:U.attributes.position!==void 0,morphTargets:U.morphAttributes.position!==void 0,morphNormals:U.morphAttributes.normal!==void 0,morphColors:U.morphAttributes.color!==void 0,morphTargetsCount:gt,morphTextureStride:Tt,numSunLights:M.sun.length,numDirLights:M.directional.length,numPointLights:M.point.length,numSpotLights:M.spot.length,numSpotLightMaps:M.spotLightMap.length,numRectAreaLights:M.rectArea.length,numHemiLights:M.hemi.length,numSunLightShadows:M.sunShadowMap.length,numDirLightShadows:M.directionalShadowMap.length,numPointLightShadows:M.pointShadowMap.length,numSpotLightShadows:M.spotShadowMap.length,numSpotLightShadowsWithMaps:M.numSpotLightShadowsWithMaps,numLightProbeGrids:D.filter(At=>At.texture!==null).length,numClippingPlanes:r.numPlanes,numClipIntersection:r.numIntersection,dithering:_.dithering,shadowMapEnabled:s.shadowMap.enabled&&R.length>0,shadowMapType:s.shadowMap.type,toneMapping:ut,decodeVideoTexture:bt&&_.map.isVideoTexture===!0&&re.getTransfer(_.map.colorSpace)===Se,decodeVideoTextureEmissive:ne&&_.emissiveMap.isVideoTexture===!0&&re.getTransfer(_.emissiveMap.colorSpace)===Se,premultipliedAlpha:_.premultipliedAlpha,doubleSided:_.side===je,flipSided:_.side===ri,useDepthPacking:_.depthPacking>=0,depthPacking:_.depthPacking||0,index0AttributeName:_.index0AttributeName,extensionClipCullDistance:Vt&&_.extensions.clipCullDistance===!0&&e.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(Vt&&_.extensions.multiDraw===!0||Ot)&&e.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:e.has("KHR_parallel_shader_compile"),customProgramCacheKey:_.customProgramCacheKey()};return Bt.vertexUv1s=l.has(1),Bt.vertexUv2s=l.has(2),Bt.vertexUv3s=l.has(3),l.clear(),Bt}function x(_){let M=[];if(_.shaderID?M.push(_.shaderID):(M.push(_.customVertexShaderID),M.push(_.customFragmentShaderID)),_.defines!==void 0)for(let R in _.defines)M.push(R),M.push(_.defines[R]);return _.isRawShaderMaterial===!1&&(d(M,_),p(M,_)),M.push(_.customProgramCacheKey),M.join()}function d(_,M){_.push(M.precision),_.push(M.outputColorSpace),_.push(M.envMapMode),_.push(M.envMapPMREM),_.push(M.envMapMaxLod),_.push(M.envMapSize),_.push(M.mapUv),_.push(M.alphaMapUv),_.push(M.lightMapUv),_.push(M.aoMapUv),_.push(M.bumpMapUv),_.push(M.normalMapUv),_.push(M.displacementMapUv),_.push(M.emissiveMapUv),_.push(M.metalnessMapUv),_.push(M.roughnessMapUv),_.push(M.anisotropyMapUv),_.push(M.clearcoatMapUv),_.push(M.clearcoatNormalMapUv),_.push(M.clearcoatRoughnessMapUv),_.push(M.diffuseRoughnessMapUv),_.push(M.iridescenceMapUv),_.push(M.iridescenceThicknessMapUv),_.push(M.sheenColorMapUv),_.push(M.sheenRoughnessMapUv),_.push(M.specularMapUv),_.push(M.specularColorMapUv),_.push(M.specularIntensityMapUv),_.push(M.transmissionMapUv),_.push(M.thicknessMapUv),_.push(M.combine),_.push(M.fogExp2),_.push(M.sizeAttenuation),_.push(M.morphTargetsCount),_.push(M.numSunLights),_.push(M.numDirLights),_.push(M.numPointLights),_.push(M.numSpotLights),_.push(M.numSpotLightMaps),_.push(M.numHemiLights),_.push(M.numRectAreaLights),_.push(M.numSunLightShadows),_.push(M.numDirLightShadows),_.push(M.numPointLightShadows),_.push(M.numSpotLightShadows),_.push(M.numSpotLightShadowsWithMaps),_.push(M.numLightProbeGrids),_.push(M.shadowMapType),_.push(M.toneMapping),_.push(M.numClippingPlanes),_.push(M.numClipIntersection),_.push(M.depthPacking)}function p(_,M){a.disableAll(),M.instancing&&a.enable(0),M.instancingColor&&a.enable(1),M.instancingMorph&&a.enable(2),M.matcap&&a.enable(3),M.envMap&&a.enable(4),M.normalMapObjectSpace&&a.enable(5),M.normalMapTangentSpace&&a.enable(6),M.clearcoat&&a.enable(7),M.iridescence&&a.enable(8),M.alphaTest&&a.enable(9),M.vertexColors&&a.enable(10),M.vertexAlphas&&a.enable(11),M.vertexUv1s&&a.enable(12),M.vertexUv2s&&a.enable(13),M.vertexUv3s&&a.enable(14),M.vertexTangents&&a.enable(15),M.anisotropy&&a.enable(16),M.alphaHash&&a.enable(17),M.batching&&a.enable(18),M.dispersion&&a.enable(19),M.retroreflection&&a.enable(24),M.diffuseRoughness&&a.enable(25),M.batchingColor&&a.enable(20),M.gradientMap&&a.enable(21),M.packedNormalMap&&a.enable(22),M.vertexNormals&&a.enable(23),_.push(a.mask),a.disableAll(),M.fog&&a.enable(0),M.useFog&&a.enable(1),M.flatShading&&a.enable(2),M.logarithmicDepthBuffer&&a.enable(3),M.reversedDepthBuffer&&a.enable(4),M.skinning&&a.enable(5),M.morphTargets&&a.enable(6),M.morphNormals&&a.enable(7),M.morphColors&&a.enable(8),M.premultipliedAlpha&&a.enable(9),M.shadowMapEnabled&&a.enable(10),M.doubleSided&&a.enable(11),M.flipSided&&a.enable(12),M.useDepthPacking&&a.enable(13),M.dithering&&a.enable(14),M.transmission&&a.enable(15),M.sheen&&a.enable(16),M.opaque&&a.enable(17),M.pointsUvs&&a.enable(18),M.decodeVideoTexture&&a.enable(19),M.decodeVideoTextureEmissive&&a.enable(20),M.alphaToCoverage&&a.enable(21),M.numLightProbeGrids>0&&a.enable(22),M.hasPositionAttribute&&a.enable(23),_.push(a.mask)}function y(_){let M=f[_.type],R;if(M){let T=Ji[M];R=cu.clone(T.uniforms)}else R=_.uniforms;return R}function v(_,M){let R=h.get(M);return R!==void 0?++R.usedTimes:(R=new Jg(s,M,_,n),c.push(R),h.set(M,R)),R}function S(_){if(--_.usedTimes===0){let M=c.indexOf(_);c[M]=c[c.length-1],c.pop(),h.delete(_.cacheKey),_.destroy()}}function A(_){o.remove(_)}function b(){o.dispose()}return{getParameters:g,getProgramCacheKey:x,getUniforms:y,acquireProgram:v,releaseProgram:S,releaseShaderCache:A,programs:c,dispose:b}}function tx(){let s=new WeakMap;function t(a){return s.has(a)}function e(a){let o=s.get(a);return o===void 0&&(o={},s.set(a,o)),o}function i(a){s.delete(a)}function n(a,o,l){s.get(a)[o]=l}function r(){s=new WeakMap}return{has:t,get:e,remove:i,update:n,dispose:r}}function ex(s,t){return s.groupOrder!==t.groupOrder?s.groupOrder-t.groupOrder:s.renderOrder!==t.renderOrder?s.renderOrder-t.renderOrder:s.material.id!==t.material.id?s.material.id-t.material.id:s.materialVariant!==t.materialVariant?s.materialVariant-t.materialVariant:s.z!==t.z?s.z-t.z:s.id-t.id}function Cu(s,t){return s.groupOrder!==t.groupOrder?s.groupOrder-t.groupOrder:s.renderOrder!==t.renderOrder?s.renderOrder-t.renderOrder:s.z!==t.z?t.z-s.z:s.id-t.id}function Iu(){let s=[],t=0,e=[],i=[],n=[];function r(){t=0,e.length=0,i.length=0,n.length=0}function a(f){let m=0;return f.isInstancedMesh&&(m+=2),f.isSkinnedMesh&&(m+=1),m}function o(f,m,g,x,d,p){let y=s[t];return y===void 0?(y={id:f.id,object:f,geometry:m,material:g,materialVariant:a(f),groupOrder:x,renderOrder:f.renderOrder,z:d,group:p},s[t]=y):(y.id=f.id,y.object=f,y.geometry=m,y.material=g,y.materialVariant=a(f),y.groupOrder=x,y.renderOrder=f.renderOrder,y.z=d,y.group=p),t++,y}function l(f,m,g,x,d,p,y){y.reversedDepth===!0&&(d=-d);let v=o(f,m,g,x,d,p);g.transmission>0?i.push(v):g.transparent===!0?n.push(v):e.push(v)}function c(f,m,g,x,d,p){let y=o(f,m,g,x,d,p);g.transmission>0?i.unshift(y):g.transparent===!0?n.unshift(y):e.unshift(y)}function h(f,m){e.length>1&&e.sort(f||ex),i.length>1&&i.sort(m||Cu),n.length>1&&n.sort(m||Cu)}function u(){for(let f=t,m=s.length;f<m;f++){let g=s[f];if(g.id===null)break;g.id=null,g.object=null,g.geometry=null,g.material=null,g.group=null}}return{opaque:e,transmissive:i,transparent:n,init:r,push:l,unshift:c,finish:u,sort:h}}function ix(){let s=new WeakMap;function t(i,n){let r=s.get(i),a;return r===void 0?(a=new Iu,s.set(i,[a])):n>=r.length?(a=new Iu,r.push(a)):a=r[n],a}function e(){s=new WeakMap}return{get:t,dispose:e}}function nx(){let s={};return{get:function(t){if(s[t.id]!==void 0)return s[t.id];let e;switch(t.type){case"SunLight":case"DirectionalLight":e={direction:new z,color:new me};break;case"SpotLight":e={position:new z,direction:new z,color:new me,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":e={position:new z,color:new me,distance:0,decay:0};break;case"HemisphereLight":e={direction:new z,skyColor:new me,groundColor:new me};break;case"RectAreaLight":e={color:new me,position:new z,halfWidth:new z,halfHeight:new z};break}return s[t.id]=e,e}}}function sx(){let s={};return{get:function(t){if(s[t.id]!==void 0)return s[t.id];let e;switch(t.type){case"SunLight":case"DirectionalLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new le};break;case"SpotLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new le};break;case"PointLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new le,shadowCameraNear:1,shadowCameraFar:1e3};break}return s[t.id]=e,e}}}var rx=0;function ax(s,t){return(t.castShadow?2:0)-(s.castShadow?2:0)+(t.map?1:0)-(s.map?1:0)}function ox(s){let t=new nx,e=sx(),i={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1},ambient:[0,0,0],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0},n=new z,r=new ve,a=new ve;function o(c){let h=0,u=0,f=0,m=0,g=0,x=0,d=0,p=0,y=0,v=0,S=0,A=0,b=0,_=0,M=0,R=0;c.sort(ax);for(let P=0,D=c.length;P<D;P++){let L=c[P],U=L.color,O=L.intensity,V=L.distance,B=null;if(L.shadow&&L.shadow.map&&(L.shadow.map.texture.format===wn?B=L.shadow.map.texture:B=L.shadow.map.depthTexture||L.shadow.map.texture),L.isAmbientLight)h+=U.r*O,u+=U.g*O,f+=U.b*O;else if(L.isSunLight){let j=t.get(L);if(j.color.copy(L.color).multiplyScalar(L.intensity),L.castShadow){let X=L.shadow,$=e.get(L);$.shadowIntensity=X.intensity,$.shadowBias=X.bias,$.shadowNormalBias=X.normalBias,$.shadowRadius=X.radius,$.shadowMapSize.copy(X.mapSize).multiply(X.getFrameExtents()),i.sunShadow[g]=$,i.sunShadowMap[g]=B;let gt=X.getViewportCount();for(let Tt=0;Tt<gt;Tt++)i.sunShadowMatrix[x+Tt]=X.getMatrix(Tt),i.sunShadowCascade[x+Tt]=X._cascadeData[Tt];x+=gt,g++}i.sun[m]=j,m++}else if(L.isDirectionalLight){let j=t.get(L);if(j.color.copy(L.color).multiplyScalar(L.intensity),L.castShadow){let X=L.shadow,$=e.get(L);$.shadowIntensity=X.intensity,$.shadowBias=X.bias,$.shadowNormalBias=X.normalBias,$.shadowRadius=X.radius,$.shadowMapSize=X.mapSize,i.directionalShadow[d]=$,i.directionalShadowMap[d]=B,i.directionalShadowMatrix[d]=L.shadow.matrix,A++}i.directional[d]=j,d++}else if(L.isSpotLight){let j=t.get(L);j.position.setFromMatrixPosition(L.matrixWorld),j.color.copy(U).multiplyScalar(O),j.distance=V,j.coneCos=Math.cos(L.angle),j.penumbraCos=Math.cos(L.angle*(1-L.penumbra)),j.decay=L.decay,i.spot[y]=j;let X=L.shadow;if(L.map&&(i.spotLightMap[M]=L.map,M++,X.updateMatrices(L),L.castShadow&&R++),i.spotLightMatrix[y]=X.matrix,L.castShadow){let $=e.get(L);$.shadowIntensity=X.intensity,$.shadowBias=X.bias,$.shadowNormalBias=X.normalBias,$.shadowRadius=X.radius,$.shadowMapSize=X.mapSize,i.spotShadow[y]=$,i.spotShadowMap[y]=B,_++}y++}else if(L.isRectAreaLight){let j=t.get(L);j.color.copy(U).multiplyScalar(O),j.halfWidth.set(L.width*.5,0,0),j.halfHeight.set(0,L.height*.5,0),i.rectArea[v]=j,v++}else if(L.isPointLight){let j=t.get(L);if(j.color.copy(L.color).multiplyScalar(L.intensity),j.distance=L.distance,j.decay=L.decay,L.castShadow){let X=L.shadow,$=e.get(L);$.shadowIntensity=X.intensity,$.shadowBias=X.bias,$.shadowNormalBias=X.normalBias,$.shadowRadius=X.radius,$.shadowMapSize=X.mapSize,$.shadowCameraNear=X.camera.near,$.shadowCameraFar=X.camera.far,i.pointShadow[p]=$,i.pointShadowMap[p]=B,i.pointShadowMatrix[p]=L.shadow.matrix,b++}i.point[p]=j,p++}else if(L.isHemisphereLight){let j=t.get(L);j.skyColor.copy(L.color).multiplyScalar(O),j.groundColor.copy(L.groundColor).multiplyScalar(O),i.hemi[S]=j,S++}}v>0&&(s.has("OES_texture_float_linear")===!0?(i.rectAreaLTC1=Et.LTC_FLOAT_1,i.rectAreaLTC2=Et.LTC_FLOAT_2):(i.rectAreaLTC1=Et.LTC_HALF_1,i.rectAreaLTC2=Et.LTC_HALF_2)),i.ambient[0]=h,i.ambient[1]=u,i.ambient[2]=f;let T=i.hash;(T.sunLength!==m||T.directionalLength!==d||T.pointLength!==p||T.spotLength!==y||T.rectAreaLength!==v||T.hemiLength!==S||T.numSunShadows!==g||T.numDirectionalShadows!==A||T.numPointShadows!==b||T.numSpotShadows!==_||T.numSpotMaps!==M)&&(i.sun.length=m,i.directional.length=d,i.spot.length=y,i.rectArea.length=v,i.point.length=p,i.hemi.length=S,i.sunShadow.length=g,i.sunShadowMap.length=g,i.sunShadowMatrix.length=x,i.sunShadowCascade.length=x,i.directionalShadow.length=A,i.directionalShadowMap.length=A,i.directionalShadowMatrix.length=A,i.pointShadow.length=b,i.pointShadowMap.length=b,i.pointShadowMatrix.length=b,i.spotShadow.length=_,i.spotShadowMap.length=_,i.spotLightMatrix.length=_+M-R,i.spotLightMap.length=M,i.numSpotLightShadowsWithMaps=R,T.sunLength=m,T.directionalLength=d,T.pointLength=p,T.spotLength=y,T.rectAreaLength=v,T.hemiLength=S,T.numSunShadows=g,T.numDirectionalShadows=A,T.numPointShadows=b,T.numSpotShadows=_,T.numSpotMaps=M,i.version=rx++)}function l(c,h){let u=0,f=0,m=0,g=0,x=0,d=0,p=h.matrixWorldInverse;for(let y=0,v=c.length;y<v;y++){let S=c[y];if(S.isSunLight){let A=i.sun[u];A.direction.setFromMatrixPosition(S.matrixWorld),A.direction.transformDirection(p),u++}else if(S.isDirectionalLight){let A=i.directional[f];A.direction.setFromMatrixPosition(S.matrixWorld),n.setFromMatrixPosition(S.target.matrixWorld),A.direction.sub(n),A.direction.transformDirection(p),f++}else if(S.isSpotLight){let A=i.spot[g];A.position.setFromMatrixPosition(S.matrixWorld),A.position.applyMatrix4(p),A.direction.setFromMatrixPosition(S.matrixWorld),n.setFromMatrixPosition(S.target.matrixWorld),A.direction.sub(n),A.direction.transformDirection(p),g++}else if(S.isRectAreaLight){let A=i.rectArea[x];A.position.setFromMatrixPosition(S.matrixWorld),A.position.applyMatrix4(p),a.identity(),r.copy(S.matrixWorld),r.premultiply(p),a.extractRotation(r),A.halfWidth.set(S.width*.5,0,0),A.halfHeight.set(0,S.height*.5,0),A.halfWidth.applyMatrix4(a),A.halfHeight.applyMatrix4(a),x++}else if(S.isPointLight){let A=i.point[m];A.position.setFromMatrixPosition(S.matrixWorld),A.position.applyMatrix4(p),m++}else if(S.isHemisphereLight){let A=i.hemi[d];A.direction.setFromMatrixPosition(S.matrixWorld),A.direction.transformDirection(p),d++}}}return{setup:o,setupView:l,state:i}}function Pu(s){let t=new ox(s),e=[],i=[],n=[];function r(u){h.camera=u,e.length=0,i.length=0,n.length=0}function a(u){u.isLightProbeGrid?n.push(u):e.push(u)}function o(u){i.push(u)}function l(){t.setup(e),n.sort((u,f)=>u.priority-f.priority||u.id-f.id)}function c(u){t.setupView(e,u)}let h={lightsArray:e,shadowsArray:i,lightProbeGridArray:n,camera:null,lights:t,transmissionRenderTarget:{},textureUnits:0};return{init:r,state:h,setupLights:l,setupLightsView:c,pushLight:a,pushShadow:o}}function lx(s){let t=new WeakMap;function e(n,r=0){let a=t.get(n),o;return a===void 0?(o=new Pu(s),t.set(n,[o])):r>=a.length?(o=new Pu(s),a.push(o)):o=a[r],o}function i(){t=new WeakMap}return{get:e,dispose:i}}var cx=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,hx=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = textureLod( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution, 0.0 ).rg;
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = textureLod( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution, 0.0 ).r;
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( max( 0.0, squared_mean - mean * mean ) );
	gl_FragColor = vec4( mean, std_dev, 0.0, 1.0 );
}`,ux=[new z(1,0,0),new z(-1,0,0),new z(0,1,0),new z(0,-1,0),new z(0,0,1),new z(0,0,-1)],fx=[new z(0,-1,0),new z(0,-1,0),new z(0,0,1),new z(0,0,-1),new z(0,-1,0),new z(0,-1,0)],Lu=new ve,gr=new z,uc=new z;function dx(s,t,e){let i=new ln,n=new le,r=new le,a=new Me,o=new va,l=new ya,c={},h=e.maxTextureSize,u={[Ni]:ri,[ri]:Ni,[je]:je},f=new Mi({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new le},radius:{value:4}},vertexShader:cx,fragmentShader:hx}),m=f.clone();m.defines.HORIZONTAL_PASS=1;let g=new Le;g.setAttribute("position",new ue(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let x=new be(g,f),d=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=ar;let p=this.type;this.render=function(b,_,M){if(d.enabled===!1||d.autoUpdate===!1&&d.needsUpdate===!1||b.length===0)return;this.type===Eh&&(Xt("WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead."),this.type=ar);let R=s.getRenderTarget(),T=s.getActiveCubeFace(),P=s.getActiveMipmapLevel(),D=s.state;D.setBlending(cn),D.buffers.depth.getReversed()===!0?D.buffers.color.setClear(0,0,0,0):D.buffers.color.setClear(1,1,1,1),D.buffers.depth.setTest(!0),D.setScissorTest(!1);let L=p!==this.type;L&&_.traverse(function(U){U.material&&(Array.isArray(U.material)?U.material.forEach(O=>O.needsUpdate=!0):U.material.needsUpdate=!0)});for(let U=0,O=b.length;U<O;U++){let V=b[U],B=V.shadow;if(B===void 0){Xt("WebGLShadowMap:",V,"has no shadow.");continue}if(B.autoUpdate===!1&&B.needsUpdate===!1)continue;n.copy(B.mapSize);let j=B.getFrameExtents();n.multiply(j),r.copy(B.mapSize),(n.x>h||n.y>h)&&(n.x>h&&(r.x=Math.floor(h/j.x),n.x=r.x*j.x,B.mapSize.x=r.x),n.y>h&&(r.y=Math.floor(h/j.y),n.y=r.y*j.y,B.mapSize.y=r.y));let X=s.state.buffers.depth.getReversed();if(B.camera._reversedDepth=X,B.map===null||L===!0){if(B.map!==null&&(B.map.depthTexture!==null&&(B.map.depthTexture.dispose(),B.map.depthTexture=null),B.map.dispose()),this.type===As){if(V.isPointLight){Xt("WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.");continue}B.map=new $e(n.x,n.y,{format:wn,type:Di,minFilter:si,magFilter:si,generateMipmaps:!1}),B.map.texture.name=V.name+".shadowMap",B.map.depthTexture=new Li(n.x,n.y,Si),B.map.depthTexture.name=V.name+".shadowMapDepth",B.map.depthTexture.format=Vi,B.map.depthTexture.compareFunction=null,B.map.depthTexture.minFilter=ye,B.map.depthTexture.magFilter=ye}else V.isPointLight?(B.map=new _r(n.x),B.map.depthTexture=new er(n.x,mi)):(B.map=new $e(n.x,n.y),B.map.depthTexture=new Li(n.x,n.y,mi)),B.map.depthTexture.name=V.name+".shadowMap",B.map.depthTexture.format=Vi,this.type===ar?(B.map.depthTexture.compareFunction=X?jl:$l,B.map.depthTexture.minFilter=si,B.map.depthTexture.magFilter=si):(B.map.depthTexture.compareFunction=null,B.map.depthTexture.minFilter=ye,B.map.depthTexture.magFilter=ye);B.camera.updateProjectionMatrix()}B.map.isWebGLCubeRenderTarget!==!0&&(B.map.width!==n.x||B.map.height!==n.y)&&B.map.setSize(n.x,n.y);let $=B.map.isWebGLCubeRenderTarget?6:B.getViewportCount();V.isPointLight!==!0&&B.updateMatrices(V,M);let gt=(B.camera.layers.mask&4294967294)!==0?B.camera.layers:M.layers;for(let Tt=0;Tt<$;Tt++){let Zt=B.getCamera(Tt);if(V.isPointLight){let Q=B.camera,G=B.matrix,Y=V.distance||Q.far;Y!==Q.far&&(Q.far=Y,Q.updateProjectionMatrix()),gr.setFromMatrixPosition(V.matrixWorld),Q.position.copy(gr),uc.copy(Q.position),uc.add(ux[Tt]),Q.up.copy(fx[Tt]),Q.lookAt(uc),Q.updateMatrixWorld(),G.makeTranslation(-gr.x,-gr.y,-gr.z),Lu.multiplyMatrices(Q.projectionMatrix,Q.matrixWorldInverse),B._frustum.setFromProjectionMatrix(Lu,Q.coordinateSystem,Q.reversedDepth)}if(B.map.isWebGLCubeRenderTarget)s.setRenderTarget(B.map,Tt),s.clear();else{Tt===0&&(s.setRenderTarget(B.map),s.clear());let Q=B.getViewport(Tt);a.set(r.x*Q.x,r.y*Q.y,r.x*Q.z,r.y*Q.w),D.viewport(a)}i=B.getFrustum(Tt),S(_,M,Zt,V,gt,this.type)}B.isPointLightShadow!==!0&&this.type===As&&y(B,M),B.needsUpdate=!1}p=this.type,d.needsUpdate=!1,s.setRenderTarget(R,T,P)};function y(b,_){let M=t.update(x);f.defines.VSM_SAMPLES!==b.blurSamples&&(f.defines.VSM_SAMPLES=b.blurSamples,m.defines.VSM_SAMPLES=b.blurSamples,f.needsUpdate=!0,m.needsUpdate=!0),b.mapPass===null?b.mapPass=new $e(n.x,n.y,{format:wn,type:Di}):(b.mapPass.width!==b.map.width||b.mapPass.height!==b.map.height)&&b.mapPass.setSize(b.map.width,b.map.height),f.uniforms.shadow_pass.value=b.map.depthTexture,f.uniforms.resolution.value.set(b.map.width,b.map.height),f.uniforms.radius.value=b.radius,s.setRenderTarget(b.mapPass),s.clear(),s.renderBufferDirect(_,null,M,f,x,null),m.uniforms.shadow_pass.value=b.mapPass.texture,m.uniforms.resolution.value.set(b.map.width,b.map.height),m.uniforms.radius.value=b.radius,s.setRenderTarget(b.map),s.clear(),s.renderBufferDirect(_,null,M,m,x,null)}function v(b,_,M,R){let T=null,P=M.isPointLight===!0?b.customDistanceMaterial:b.customDepthMaterial;if(P!==void 0)T=P;else if(T=M.isPointLight===!0?l:o,s.localClippingEnabled&&_.clipShadows===!0&&Array.isArray(_.clippingPlanes)&&_.clippingPlanes.length!==0||_.displacementMap&&_.displacementScale!==0||_.alphaMap&&_.alphaTest>0||_.map&&_.alphaTest>0||_.alphaToCoverage===!0){let D=T.uuid,L=_.uuid,U=c[D];U===void 0&&(U={},c[D]=U);let O=U[L];O===void 0&&(O=T.clone(),U[L]=O,_.addEventListener("dispose",A)),T=O}if(T.visible=_.visible,T.wireframe=_.wireframe,R===As?T.side=_.shadowSide!==null?_.shadowSide:_.side:T.side=_.shadowSide!==null?_.shadowSide:u[_.side],T.alphaMap=_.alphaMap,T.alphaTest=_.alphaToCoverage===!0?.5:_.alphaTest,T.map=_.map,T.clipShadows=_.clipShadows,T.clippingPlanes=_.clippingPlanes,T.clipIntersection=_.clipIntersection,T.displacementMap=_.displacementMap,T.displacementScale=_.displacementScale,T.displacementBias=_.displacementBias,T.wireframeLinewidth=_.wireframeLinewidth,T.linewidth=_.linewidth,M.isPointLight===!0&&T.isMeshDistanceMaterial===!0){let D=s.properties.get(T);D.light=M}return T}function S(b,_,M,R,T,P){if(b.visible===!1)return;if(b.layers.test(T)&&(b.isMesh||b.isLine||b.isPoints)&&(b.castShadow||b.receiveShadow&&P===As)&&(!b.frustumCulled||b.intersectsFrustum(i))){b.modelViewMatrix.multiplyMatrices(M.matrixWorldInverse,b.matrixWorld);let U=t.update(b),O=b.material;if(Array.isArray(O)){let V=U.groups;for(let B=0,j=V.length;B<j;B++){let X=V[B],$=O[X.materialIndex];if($&&$.visible){let gt=v(b,$,R,P);b.onBeforeShadow(s,b,_,M,U,gt,X),s.renderBufferDirect(M,null,U,gt,b,X),b.onAfterShadow(s,b,_,M,U,gt,X)}}}else if(O.visible){let V=v(b,O,R,P);b.onBeforeShadow(s,b,_,M,U,V,null),s.renderBufferDirect(M,null,U,V,b,null),b.onAfterShadow(s,b,_,M,U,V,null)}}let L=b.children;for(let U=0,O=L.length;U<O;U++)S(L[U],_,M,R,T,P)}function A(b){b.target.removeEventListener("dispose",A);for(let M in c){let R=c[M],T=b.target.uuid;T in R&&(R[T].dispose(),delete R[T])}}}function px(s,t){function e(){let N=!1,tt=new Me,ht=null,dt=new Me(0,0,0,0);return{setMask:function(St){ht!==St&&!N&&(s.colorMask(St,St,St,St),ht=St)},setLocked:function(St){N=St},setClear:function(St,wt,Vt,ut,Qt){Qt===!0&&(St*=ut,wt*=ut,Vt*=ut),tt.set(St,wt,Vt,ut),dt.equals(tt)===!1&&(s.clearColor(St,wt,Vt,ut),dt.copy(tt))},reset:function(){N=!1,ht=null,dt.set(-1,0,0,0)}}}function i(){let N=!1,tt=!1,ht=null,dt=null,St=null;return{setReversed:function(wt){if(tt!==wt){let Vt=t.get("EXT_clip_control");wt?Vt.clipControlEXT(Vt.LOWER_LEFT_EXT,Vt.ZERO_TO_ONE_EXT):Vt.clipControlEXT(Vt.LOWER_LEFT_EXT,Vt.NEGATIVE_ONE_TO_ONE_EXT),tt=wt;let ut=St;St=null,this.setClear(ut)}},getReversed:function(){return tt},setTest:function(wt){wt?et(s.DEPTH_TEST):ct(s.DEPTH_TEST)},setMask:function(wt){ht!==wt&&!N&&(s.depthMask(wt),ht=wt)},setFunc:function(wt){if(tt&&(wt=ru[wt]),dt!==wt){switch(wt){case ea:s.depthFunc(s.NEVER);break;case ia:s.depthFunc(s.ALWAYS);break;case na:s.depthFunc(s.LESS);break;case ms:s.depthFunc(s.LEQUAL);break;case sa:s.depthFunc(s.EQUAL);break;case ra:s.depthFunc(s.GEQUAL);break;case aa:s.depthFunc(s.GREATER);break;case oa:s.depthFunc(s.NOTEQUAL);break;default:s.depthFunc(s.LEQUAL)}dt=wt}},setLocked:function(wt){N=wt},setClear:function(wt){St!==wt&&(St=wt,tt&&(wt=1-wt),s.clearDepth(wt))},reset:function(){N=!1,ht=null,dt=null,St=null,tt=!1}}}function n(){let N=!1,tt=null,ht=null,dt=null,St=null,wt=null,Vt=null,ut=null,Qt=null;return{setTest:function(Bt){N||(Bt?et(s.STENCIL_TEST):ct(s.STENCIL_TEST))},setMask:function(Bt){tt!==Bt&&!N&&(s.stencilMask(Bt),tt=Bt)},setFunc:function(Bt,At,ee){(ht!==Bt||dt!==At||St!==ee)&&(s.stencilFunc(Bt,At,ee),ht=Bt,dt=At,St=ee)},setOp:function(Bt,At,ee){(wt!==Bt||Vt!==At||ut!==ee)&&(s.stencilOp(Bt,At,ee),wt=Bt,Vt=At,ut=ee)},setLocked:function(Bt){N=Bt},setClear:function(Bt){Qt!==Bt&&(s.clearStencil(Bt),Qt=Bt)},reset:function(){N=!1,tt=null,ht=null,dt=null,St=null,wt=null,Vt=null,ut=null,Qt=null}}}let r=new e,a=new i,o=new n,l={},c=new WeakMap,h={},u={},f={},m=new WeakMap,g=[],x=null,d=!1,p=null,y=null,v=null,S=null,A=null,b=null,_=null,M=new me(0,0,0),R=0,T=!1,P=null,D=null,L=null,U=null,O=null,V=s.getParameter(s.MAX_COMBINED_TEXTURE_IMAGE_UNITS),B=!1,j=0,X=s.getParameter(s.VERSION);X.indexOf("WebGL")!==-1?(j=parseFloat(/^WebGL (\d)/.exec(X)[1]),B=j>=1):X.indexOf("OpenGL ES")!==-1&&(j=parseFloat(/^OpenGL ES (\d)/.exec(X)[1]),B=j>=2);let $=null,gt={},Tt=s.getParameter(s.SCISSOR_BOX),Zt=s.getParameter(s.VIEWPORT),Q=new Me().fromArray(Tt),G=new Me().fromArray(Zt);function Y(N,tt,ht,dt){let St=new Uint8Array(4),wt=s.createTexture();s.bindTexture(N,wt),s.texParameteri(N,s.TEXTURE_MIN_FILTER,s.NEAREST),s.texParameteri(N,s.TEXTURE_MAG_FILTER,s.NEAREST);for(let Vt=0;Vt<ht;Vt++)N===s.TEXTURE_3D||N===s.TEXTURE_2D_ARRAY?s.texImage3D(tt,0,s.RGBA,1,1,dt,0,s.RGBA,s.UNSIGNED_BYTE,St):s.texImage2D(tt+Vt,0,s.RGBA,1,1,0,s.RGBA,s.UNSIGNED_BYTE,St);return wt}let rt={};rt[s.TEXTURE_2D]=Y(s.TEXTURE_2D,s.TEXTURE_2D,1),rt[s.TEXTURE_CUBE_MAP]=Y(s.TEXTURE_CUBE_MAP,s.TEXTURE_CUBE_MAP_POSITIVE_X,6),rt[s.TEXTURE_2D_ARRAY]=Y(s.TEXTURE_2D_ARRAY,s.TEXTURE_2D_ARRAY,1,1),rt[s.TEXTURE_3D]=Y(s.TEXTURE_3D,s.TEXTURE_3D,1,1),r.setClear(0,0,0,1),a.setClear(1),o.setClear(0),et(s.DEPTH_TEST),a.setFunc(ms),Kt(!1),de(Rl),et(s.CULL_FACE),jt(cn);function et(N){h[N]!==!0&&(s.enable(N),h[N]=!0)}function ct(N){h[N]!==!1&&(s.disable(N),h[N]=!1)}function Ot(N,tt){return N===s.FRAMEBUFFER?f[s.DRAW_FRAMEBUFFER]===tt&&f[s.READ_FRAMEBUFFER]===tt?!1:(s.bindFramebuffer(s.FRAMEBUFFER,tt),f[s.DRAW_FRAMEBUFFER]=tt,f[s.READ_FRAMEBUFFER]=tt,!0):f[N]===tt?!1:(s.bindFramebuffer(N,tt),f[N]=tt,!0)}function bt(N){return N===s.FRAMEBUFFER&&(N=s.DRAW_FRAMEBUFFER),f[N]||null}function Gt(N,tt){let ht=g,dt=!1;if(N){ht=m.get(tt),ht===void 0&&(ht=[],m.set(tt,ht));let St=N.textures;if(ht.length!==St.length||ht[0]!==s.COLOR_ATTACHMENT0){for(let wt=0,Vt=St.length;wt<Vt;wt++)ht[wt]=s.COLOR_ATTACHMENT0+wt;ht.length=St.length,dt=!0}}else ht[0]!==s.BACK&&(ht[0]=s.BACK,dt=!0);dt&&s.drawBuffers(ht)}function It(N){return x!==N?(s.useProgram(N),x=N,!0):!1}let kt={[Vn]:s.FUNC_ADD,[Rh]:s.FUNC_SUBTRACT,[Ch]:s.FUNC_REVERSE_SUBTRACT};kt[Ih]=s.MIN,kt[Ph]=s.MAX;let xe={[Lh]:s.ZERO,[Nh]:s.ONE,[Dh]:s.SRC_COLOR,[Pl]:s.SRC_ALPHA,[zh]:s.SRC_ALPHA_SATURATE,[Bh]:s.DST_COLOR,[Fh]:s.DST_ALPHA,[Uh]:s.ONE_MINUS_SRC_COLOR,[Ll]:s.ONE_MINUS_SRC_ALPHA,[kh]:s.ONE_MINUS_DST_COLOR,[Oh]:s.ONE_MINUS_DST_ALPHA,[Gh]:s.CONSTANT_COLOR,[Hh]:s.ONE_MINUS_CONSTANT_COLOR,[Vh]:s.CONSTANT_ALPHA,[Wh]:s.ONE_MINUS_CONSTANT_ALPHA};function jt(N,tt,ht,dt,St,wt,Vt,ut,Qt,Bt){if(N===cn){d===!0&&(ct(s.BLEND),d=!1);return}if(d===!1&&(et(s.BLEND),d=!0),N!==Th){if(N!==p||Bt!==T){if((y!==Vn||A!==Vn)&&(s.blendEquation(s.FUNC_ADD),y=Vn,A=Vn),Bt)switch(N){case Es:s.blendFuncSeparate(s.ONE,s.ONE_MINUS_SRC_ALPHA,s.ONE,s.ONE_MINUS_SRC_ALPHA);break;case Ts:s.blendFunc(s.ONE,s.ONE);break;case Cl:s.blendFuncSeparate(s.ZERO,s.ONE_MINUS_SRC_COLOR,s.ZERO,s.ONE);break;case Il:s.blendFuncSeparate(s.DST_COLOR,s.ONE_MINUS_SRC_ALPHA,s.ZERO,s.ONE);break;default:Wt("WebGLState: Invalid blending: ",N);break}else switch(N){case Es:s.blendFuncSeparate(s.SRC_ALPHA,s.ONE_MINUS_SRC_ALPHA,s.ONE,s.ONE_MINUS_SRC_ALPHA);break;case Ts:s.blendFuncSeparate(s.SRC_ALPHA,s.ONE,s.ONE,s.ONE);break;case Cl:Wt("WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case Il:Wt("WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:Wt("WebGLState: Invalid blending: ",N);break}v=null,S=null,b=null,_=null,M.set(0,0,0),R=0,p=N,T=Bt}return}St=St||tt,wt=wt||ht,Vt=Vt||dt,(tt!==y||St!==A)&&(s.blendEquationSeparate(kt[tt],kt[St]),y=tt,A=St),(ht!==v||dt!==S||wt!==b||Vt!==_)&&(s.blendFuncSeparate(xe[ht],xe[dt],xe[wt],xe[Vt]),v=ht,S=dt,b=wt,_=Vt),(ut.equals(M)===!1||Qt!==R)&&(s.blendColor(ut.r,ut.g,ut.b,Qt),M.copy(ut),R=Qt),p=N,T=!1}function Re(N,tt){N.side===je?ct(s.CULL_FACE):et(s.CULL_FACE);let ht=N.side===ri;tt&&(ht=!ht),Kt(ht),N.blending===Es&&N.transparent===!1?jt(cn):jt(N.blending,N.blendEquation,N.blendSrc,N.blendDst,N.blendEquationAlpha,N.blendSrcAlpha,N.blendDstAlpha,N.blendColor,N.blendAlpha,N.premultipliedAlpha),a.setFunc(N.depthFunc),a.setTest(N.depthTest),a.setMask(N.depthWrite),r.setMask(N.colorWrite);let dt=N.stencilWrite;o.setTest(dt),dt&&(o.setMask(N.stencilWriteMask),o.setFunc(N.stencilFunc,N.stencilRef,N.stencilFuncMask),o.setOp(N.stencilFail,N.stencilZFail,N.stencilZPass)),oe(N.polygonOffset,N.polygonOffsetFactor,N.polygonOffsetUnits),N.alphaToCoverage===!0?et(s.SAMPLE_ALPHA_TO_COVERAGE):ct(s.SAMPLE_ALPHA_TO_COVERAGE)}function Kt(N){P!==N&&(N?s.frontFace(s.CW):s.frontFace(s.CCW),P=N)}function de(N){N!==wh?(et(s.CULL_FACE),N!==D&&(N===Rl?s.cullFace(s.BACK):N===Ah?s.cullFace(s.FRONT):s.cullFace(s.FRONT_AND_BACK))):ct(s.CULL_FACE),D=N}function ne(N){N!==L&&(B&&s.lineWidth(N),L=N)}function oe(N,tt,ht){N?(et(s.POLYGON_OFFSET_FILL),(U!==tt||O!==ht)&&(U=tt,O=ht,a.getReversed()&&(tt=-tt,ht=-ht),s.polygonOffset(tt,ht))):ct(s.POLYGON_OFFSET_FILL)}function we(N){N?et(s.SCISSOR_TEST):ct(s.SCISSOR_TEST)}function q(N){N===void 0&&(N=s.TEXTURE0+V-1),$!==N&&(s.activeTexture(N),$=N)}function I(N,tt,ht){ht===void 0&&($===null?ht=s.TEXTURE0+V-1:ht=$);let dt=gt[ht];dt===void 0&&(dt={type:void 0,texture:void 0},gt[ht]=dt),(dt.type!==N||dt.texture!==tt)&&($!==ht&&(s.activeTexture(ht),$=ht),s.bindTexture(N,tt||rt[N]),dt.type=N,dt.texture=tt)}function at(){let N=gt[$];N!==void 0&&N.type!==void 0&&(s.bindTexture(N.type,null),N.type=void 0,N.texture=void 0)}function xt(){try{s.compressedTexImage2D(...arguments)}catch(N){Wt("WebGLState:",N)}}function Mt(){try{s.compressedTexImage3D(...arguments)}catch(N){Wt("WebGLState:",N)}}function it(){try{s.texSubImage2D(...arguments)}catch(N){Wt("WebGLState:",N)}}function Lt(){try{s.texSubImage3D(...arguments)}catch(N){Wt("WebGLState:",N)}}function _t(){try{s.compressedTexSubImage2D(...arguments)}catch(N){Wt("WebGLState:",N)}}function Rt(){try{s.compressedTexSubImage3D(...arguments)}catch(N){Wt("WebGLState:",N)}}function C(){try{s.texStorage2D(...arguments)}catch(N){Wt("WebGLState:",N)}}function w(){try{s.texStorage3D(...arguments)}catch(N){Wt("WebGLState:",N)}}function k(){try{s.texImage2D(...arguments)}catch(N){Wt("WebGLState:",N)}}function ot(){try{s.texImage3D(...arguments)}catch(N){Wt("WebGLState:",N)}}function nt(N){return u[N]!==void 0?u[N]:s.getParameter(N)}function ft(N,tt){u[N]!==tt&&(s.pixelStorei(N,tt),u[N]=tt)}function pt(N){Q.equals(N)===!1&&(s.scissor(N.x,N.y,N.z,N.w),Q.copy(N))}function J(N){G.equals(N)===!1&&(s.viewport(N.x,N.y,N.z,N.w),G.copy(N))}function K(N,tt){let ht=c.get(tt);ht===void 0&&(ht=new WeakMap,c.set(tt,ht));let dt=ht.get(N);dt===void 0&&(dt=s.getUniformBlockIndex(tt,N.name),s.uniformBlockBinding(tt,dt,dt),ht.set(N,dt))}function mt(N,tt,ht){let St=c.get(tt).get(N);l[St]!==ht&&(s.bindBufferBase(s.UNIFORM_BUFFER,St,ht),l[St]=ht)}function Nt(){s.disable(s.BLEND),s.disable(s.CULL_FACE),s.disable(s.DEPTH_TEST),s.disable(s.POLYGON_OFFSET_FILL),s.disable(s.SCISSOR_TEST),s.disable(s.STENCIL_TEST),s.disable(s.SAMPLE_ALPHA_TO_COVERAGE),s.blendEquation(s.FUNC_ADD),s.blendFunc(s.ONE,s.ZERO),s.blendFuncSeparate(s.ONE,s.ZERO,s.ONE,s.ZERO),s.blendColor(0,0,0,0),s.colorMask(!0,!0,!0,!0),s.clearColor(0,0,0,0),s.depthMask(!0),s.depthFunc(s.LESS),a.setReversed(!1),s.clearDepth(1),s.stencilMask(4294967295),s.stencilFunc(s.ALWAYS,0,4294967295),s.stencilOp(s.KEEP,s.KEEP,s.KEEP),s.clearStencil(0),s.cullFace(s.BACK),s.frontFace(s.CCW),s.polygonOffset(0,0),s.activeTexture(s.TEXTURE0),s.bindFramebuffer(s.FRAMEBUFFER,null),s.bindFramebuffer(s.DRAW_FRAMEBUFFER,null),s.bindFramebuffer(s.READ_FRAMEBUFFER,null),s.useProgram(null),s.lineWidth(1),s.scissor(0,0,s.canvas.width,s.canvas.height),s.viewport(0,0,s.canvas.width,s.canvas.height),s.pixelStorei(s.PACK_ALIGNMENT,4),s.pixelStorei(s.UNPACK_ALIGNMENT,4),s.pixelStorei(s.UNPACK_FLIP_Y_WEBGL,!1),s.pixelStorei(s.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),s.pixelStorei(s.UNPACK_COLORSPACE_CONVERSION_WEBGL,s.BROWSER_DEFAULT_WEBGL),s.pixelStorei(s.PACK_ROW_LENGTH,0),s.pixelStorei(s.PACK_SKIP_PIXELS,0),s.pixelStorei(s.PACK_SKIP_ROWS,0),s.pixelStorei(s.UNPACK_ROW_LENGTH,0),s.pixelStorei(s.UNPACK_IMAGE_HEIGHT,0),s.pixelStorei(s.UNPACK_SKIP_PIXELS,0),s.pixelStorei(s.UNPACK_SKIP_ROWS,0),s.pixelStorei(s.UNPACK_SKIP_IMAGES,0),h={},u={},$=null,gt={},f={},l={},m=new WeakMap,g=[],x=null,d=!1,p=null,y=null,v=null,S=null,A=null,b=null,_=null,M=new me(0,0,0),R=0,T=!1,P=null,D=null,L=null,U=null,O=null,Q.set(0,0,s.canvas.width,s.canvas.height),G.set(0,0,s.canvas.width,s.canvas.height),r.reset(),a.reset(),o.reset()}return{buffers:{color:r,depth:a,stencil:o},enable:et,disable:ct,bindFramebuffer:Ot,getBoundFramebuffer:bt,drawBuffers:Gt,useProgram:It,setBlending:jt,setMaterial:Re,setFlipSided:Kt,setCullFace:de,setLineWidth:ne,setPolygonOffset:oe,setScissorTest:we,activeTexture:q,bindTexture:I,unbindTexture:at,compressedTexImage2D:xt,compressedTexImage3D:Mt,texImage2D:k,texImage3D:ot,pixelStorei:ft,getParameter:nt,updateUBOMapping:K,uniformBlockBinding:mt,texStorage2D:C,texStorage3D:w,texSubImage2D:it,texSubImage3D:Lt,compressedTexSubImage2D:_t,compressedTexSubImage3D:Rt,scissor:pt,viewport:J,reset:Nt}}function mx(s,t,e,i,n,r,a){let o=t.has("WEBGL_multisampled_render_to_texture")?t.get("WEBGL_multisampled_render_to_texture"):null,l=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),c=new le,h=new WeakMap,u=new Set,f,m=new WeakMap,g=new Set,x=new FinalizationRegistry(C=>g.delete(C)),d=!1;try{d=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function p(C,w){return d?new OffscreenCanvas(C,w):Ys("canvas")}function y(C,w,k){let ot=1,nt=Rt(C);if((nt.width>k||nt.height>k)&&(ot=k/Math.max(nt.width,nt.height)),ot<1)if(typeof HTMLImageElement<"u"&&C instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&C instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&C instanceof ImageBitmap||typeof VideoFrame<"u"&&C instanceof VideoFrame){let ft=Math.floor(ot*nt.width),pt=Math.floor(ot*nt.height);f===void 0&&(f=p(ft,pt));let J=w?p(ft,pt):f;return J.width=ft,J.height=pt,J.getContext("2d").drawImage(C,0,0,ft,pt),Xt("WebGLRenderer: Texture has been resized from ("+nt.width+"x"+nt.height+") to ("+ft+"x"+pt+")."),J}else return"data"in C&&Xt("WebGLRenderer: Image in DataTexture is too big ("+nt.width+"x"+nt.height+")."),C;return C}function v(C){return C.type===Si&&(t.has("OES_texture_float_linear")===!1||t.has("EXT_color_buffer_float")===!1)?!1:C.generateMipmaps}function S(C){s.generateMipmap(C)}function A(C){return C.isWebGLCubeRenderTarget?s.TEXTURE_CUBE_MAP:C.isWebGL3DRenderTarget?s.TEXTURE_3D:C.isWebGLArrayRenderTarget||C.isCompressedArrayTexture?s.TEXTURE_2D_ARRAY:s.TEXTURE_2D}function b(C,w,k,ot,nt,ft=!1){if(C!==null){if(s[C]!==void 0)return s[C];Xt("WebGLRenderer: Attempt to use non-existing WebGL internal format '"+C+"'")}let pt;ot&&(pt=t.get("EXT_texture_norm16"),pt||Xt("WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension"));let J=w;if(w===s.RED&&(k===s.FLOAT&&(J=s.R32F),k===s.HALF_FLOAT&&(J=s.R16F),k===s.UNSIGNED_BYTE&&(J=s.R8),k===s.UNSIGNED_SHORT&&pt&&(J=pt.R16_EXT),k===s.SHORT&&pt&&(J=pt.R16_SNORM_EXT)),w===s.RED_INTEGER&&(k===s.UNSIGNED_BYTE&&(J=s.R8UI),k===s.UNSIGNED_SHORT&&(J=s.R16UI),k===s.UNSIGNED_INT&&(J=s.R32UI),k===s.BYTE&&(J=s.R8I),k===s.SHORT&&(J=s.R16I),k===s.INT&&(J=s.R32I)),w===s.RG&&(k===s.FLOAT&&(J=s.RG32F),k===s.HALF_FLOAT&&(J=s.RG16F),k===s.UNSIGNED_BYTE&&(J=s.RG8),k===s.UNSIGNED_SHORT&&pt&&(J=pt.RG16_EXT),k===s.SHORT&&pt&&(J=pt.RG16_SNORM_EXT)),w===s.RG_INTEGER&&(k===s.UNSIGNED_BYTE&&(J=s.RG8UI),k===s.UNSIGNED_SHORT&&(J=s.RG16UI),k===s.UNSIGNED_INT&&(J=s.RG32UI),k===s.BYTE&&(J=s.RG8I),k===s.SHORT&&(J=s.RG16I),k===s.INT&&(J=s.RG32I)),w===s.RGB_INTEGER&&(k===s.UNSIGNED_BYTE&&(J=s.RGB8UI),k===s.UNSIGNED_SHORT&&(J=s.RGB16UI),k===s.UNSIGNED_INT&&(J=s.RGB32UI),k===s.BYTE&&(J=s.RGB8I),k===s.SHORT&&(J=s.RGB16I),k===s.INT&&(J=s.RGB32I)),w===s.RGBA_INTEGER&&(k===s.UNSIGNED_BYTE&&(J=s.RGBA8UI),k===s.UNSIGNED_SHORT&&(J=s.RGBA16UI),k===s.UNSIGNED_INT&&(J=s.RGBA32UI),k===s.BYTE&&(J=s.RGBA8I),k===s.SHORT&&(J=s.RGBA16I),k===s.INT&&(J=s.RGBA32I)),w===s.RGB&&(k===s.UNSIGNED_SHORT&&pt&&(J=pt.RGB16_EXT),k===s.SHORT&&pt&&(J=pt.RGB16_SNORM_EXT),k===s.UNSIGNED_INT_5_9_9_9_REV&&(J=s.RGB9_E5),k===s.UNSIGNED_INT_10F_11F_11F_REV&&(J=s.R11F_G11F_B10F)),w===s.RGBA){let K=ft?qs:re.getTransfer(nt);k===s.FLOAT&&(J=s.RGBA32F),k===s.HALF_FLOAT&&(J=s.RGBA16F),k===s.UNSIGNED_BYTE&&(J=K===Se?s.SRGB8_ALPHA8:s.RGBA8),k===s.UNSIGNED_SHORT&&pt&&(J=pt.RGBA16_EXT),k===s.SHORT&&pt&&(J=pt.RGBA16_SNORM_EXT),k===s.UNSIGNED_SHORT_4_4_4_4&&(J=s.RGBA4),k===s.UNSIGNED_SHORT_5_5_5_1&&(J=s.RGB5_A1)}return(J===s.R16F||J===s.R32F||J===s.RG16F||J===s.RG32F||J===s.RGBA16F||J===s.RGBA32F)&&t.get("EXT_color_buffer_float"),J}function _(C,w){let k;return C?w===null||w===mi||w===qn?k=s.DEPTH24_STENCIL8:w===Si?k=s.DEPTH32F_STENCIL8:w===Rs&&(k=s.DEPTH24_STENCIL8,Xt("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):w===null||w===mi||w===qn?k=s.DEPTH_COMPONENT24:w===Si?k=s.DEPTH_COMPONENT32F:w===Rs&&(k=s.DEPTH_COMPONENT16),k}function M(C,w){return v(C)===!0||C.isFramebufferTexture&&C.minFilter!==ye&&C.minFilter!==si?Math.log2(Math.max(w.width,w.height))+1:C.mipmaps.length>0?C.mipmaps.length:C.isCompressedTexture&&Array.isArray(C.image)?w.mipmaps.length:1}function R(C){let w=new WeakRef(C);i.get(C).__ref=w,g.add(w),x.register(C,w,w)}function T(C){let w=i.get(C).__ref;w!==void 0&&(g.delete(w),x.unregister(w))}function P(C){L(C.target)}function D(C){U(C.target)}function L(C){C.removeEventListener("dispose",P),T(C),V(C),C.isVideoTexture&&h.delete(C),C.isHTMLTexture&&u.delete(C)}function U(C){C.removeEventListener("dispose",D),T(C),j(C)}function O(){for(let C of g){let w=C.deref();w!==void 0&&(w.isRenderTarget===!0?U(w):L(w))}g.clear(),u.clear()}function V(C){let w=i.get(C);if(w.__webglInit===void 0)return;let k=C.source,ot=m.get(k);if(ot){let nt=ot[w.__cacheKey];nt.usedTimes--,nt.usedTimes===0&&B(C),Object.keys(ot).length===0&&m.delete(k)}i.remove(C)}function B(C){let w=i.get(C);s.deleteTexture(w.__webglTexture);let k=C.source,ot=m.get(k);delete ot[w.__cacheKey],a.memory.textures--}function j(C){let w=i.get(C);w.__depthDisposeCallback&&w.__depthDisposeCallback();let k=C.depthTexture;if(k&&k.renderTarget===C&&L(k),C.isWebGLCubeRenderTarget)for(let nt=0;nt<6;nt++){if(Array.isArray(w.__webglFramebuffer[nt]))for(let ft=0;ft<w.__webglFramebuffer[nt].length;ft++)s.deleteFramebuffer(w.__webglFramebuffer[nt][ft]);else s.deleteFramebuffer(w.__webglFramebuffer[nt]);w.__webglDepthbuffer&&s.deleteRenderbuffer(w.__webglDepthbuffer[nt])}else{if(Array.isArray(w.__webglFramebuffer))for(let nt=0;nt<w.__webglFramebuffer.length;nt++)s.deleteFramebuffer(w.__webglFramebuffer[nt]);else s.deleteFramebuffer(w.__webglFramebuffer);if(w.__webglDepthbuffer&&s.deleteRenderbuffer(w.__webglDepthbuffer),w.__webglMultisampledFramebuffer&&s.deleteFramebuffer(w.__webglMultisampledFramebuffer),w.__webglColorRenderbuffer)for(let nt=0;nt<w.__webglColorRenderbuffer.length;nt++)w.__webglColorRenderbuffer[nt]&&s.deleteRenderbuffer(w.__webglColorRenderbuffer[nt]);w.__webglDepthRenderbuffer&&s.deleteRenderbuffer(w.__webglDepthRenderbuffer)}let ot=C.textures;for(let nt=0,ft=ot.length;nt<ft;nt++){let pt=i.get(ot[nt]);pt.__webglTexture&&(s.deleteTexture(pt.__webglTexture),a.memory.textures--),i.remove(ot[nt])}i.remove(C)}let X=0;function $(){X=0}function gt(){return X}function Tt(C){X=C}function Zt(){let C=X;return C>=n.maxTextures&&Xt("WebGLTextures: Trying to use "+(C+1)+" texture units while this GPU supports only "+n.maxTextures),X+=1,C}function Q(C){let w=[];return w.push(C.wrapS),w.push(C.wrapT),w.push(C.wrapR||0),w.push(C.magFilter),w.push(C.minFilter),w.push(C.anisotropy),w.push(C.internalFormat),w.push(C.format),w.push(C.type),w.push(C.generateMipmaps),w.push(C.mipmapsAutoUpdate),w.push(C.premultiplyAlpha),w.push(C.flipY),w.push(C.unpackAlignment),w.push(C.colorSpace),w.join()}function G(C,w){let k=i.get(C);if(C.isVideoTexture&&Lt(C),C.isRenderTargetTexture===!1&&C.isExternalTexture!==!0&&C.version>0&&k.__version!==C.version){let ot=C.image;if(ot===null)Xt("WebGLRenderer: Texture marked for update but no image data found.");else if(ot.complete===!1)Xt("WebGLRenderer: Texture marked for update but image is incomplete");else{jt(k,C,w);return}}else C.isExternalTexture&&(k.__webglTexture=C.sourceTexture?C.sourceTexture:null);e.bindTexture(s.TEXTURE_2D,k.__webglTexture,s.TEXTURE0+w)}function Y(C,w){let k=i.get(C);if(C.isRenderTargetTexture===!1&&C.version>0&&k.__version!==C.version){jt(k,C,w);return}else C.isExternalTexture&&(k.__webglTexture=C.sourceTexture?C.sourceTexture:null);e.bindTexture(s.TEXTURE_2D_ARRAY,k.__webglTexture,s.TEXTURE0+w)}function rt(C,w){let k=i.get(C);if(C.isRenderTargetTexture===!1&&C.version>0&&k.__version!==C.version){jt(k,C,w);return}e.bindTexture(s.TEXTURE_3D,k.__webglTexture,s.TEXTURE0+w)}function et(C,w){let k=i.get(C);if(C.version>0&&k.__version!==C.version){Re(k,C,w);return}e.bindTexture(s.TEXTURE_CUBE_MAP,k.__webglTexture,s.TEXTURE0+w)}let ct={[gs]:s.REPEAT,[Gi]:s.CLAMP_TO_EDGE,[la]:s.MIRRORED_REPEAT},Ot={[ye]:s.NEAREST,[Na]:s.NEAREST_MIPMAP_NEAREST,[Hl]:s.NEAREST_MIPMAP_LINEAR,[si]:s.LINEAR,[Yh]:s.LINEAR_MIPMAP_NEAREST,[Wn]:s.LINEAR_MIPMAP_LINEAR},bt={[$h]:s.NEVER,[Ql]:s.ALWAYS,[jh]:s.LESS,[$l]:s.LEQUAL,[Qh]:s.EQUAL,[jl]:s.GEQUAL,[tu]:s.GREATER,[eu]:s.NOTEQUAL};function Gt(C,w){let k=w.magFilter,ot=w.minFilter;if(w.type===Si&&w.format!==Vi&&w.format!==Zi&&t.has("OES_texture_float_linear")===!1&&((k!==ye||ot!==ye&&ot!==Na)&&Hi("WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device. Falling back to nearest filtering."),k=ye,ot=ot!==ye&&ot!==si&&w.mipmaps.length>0?Na:ye),s.texParameteri(C,s.TEXTURE_WRAP_S,ct[w.wrapS]),s.texParameteri(C,s.TEXTURE_WRAP_T,ct[w.wrapT]),(C===s.TEXTURE_3D||C===s.TEXTURE_2D_ARRAY)&&s.texParameteri(C,s.TEXTURE_WRAP_R,ct[w.wrapR]),s.texParameteri(C,s.TEXTURE_MAG_FILTER,Ot[k]),s.texParameteri(C,s.TEXTURE_MIN_FILTER,Ot[ot]),w.compareFunction&&(s.texParameteri(C,s.TEXTURE_COMPARE_MODE,s.COMPARE_REF_TO_TEXTURE),s.texParameteri(C,s.TEXTURE_COMPARE_FUNC,bt[w.compareFunction])),t.has("EXT_texture_filter_anisotropic")===!0){if(w.magFilter===ye||w.minFilter!==Hl&&w.minFilter!==Wn||w.type===Si&&t.has("OES_texture_float_linear")===!1)return;if(w.anisotropy>1||i.get(w).__currentAnisotropy){let nt=t.get("EXT_texture_filter_anisotropic");s.texParameterf(C,nt.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(w.anisotropy,n.getMaxAnisotropy())),i.get(w).__currentAnisotropy=w.anisotropy}}}function It(C,w){let k=!1;C.__webglInit===void 0&&(C.__webglInit=!0,w.addEventListener("dispose",P),R(w));let ot=w.source,nt=m.get(ot);nt===void 0&&(nt={},m.set(ot,nt));let ft=Q(w);if(ft!==C.__cacheKey){nt[ft]===void 0&&(nt[ft]={texture:s.createTexture(),usedTimes:0},a.memory.textures++,k=!0),nt[ft].usedTimes++;let pt=nt[C.__cacheKey];pt!==void 0&&(nt[C.__cacheKey].usedTimes--,pt.usedTimes===0&&B(w)),C.__cacheKey=ft,C.__webglTexture=nt[ft].texture}return k}function kt(C,w,k){return Math.floor(Math.floor(C/k)/w)}function xe(C,w,k,ot){let ft=C.updateRanges;if(ft.length===0)e.texSubImage2D(s.TEXTURE_2D,0,0,0,w.width,w.height,k,ot,w.data);else{ft.sort((Nt,N)=>Nt.start-N.start);let pt=0;for(let Nt=1;Nt<ft.length;Nt++){let N=ft[pt],tt=ft[Nt],ht=N.start+N.count,dt=kt(tt.start,w.width,4),St=kt(N.start,w.width,4);tt.start<=ht+1&&dt===St&&kt(tt.start+tt.count-1,w.width,4)===dt?N.count=Math.max(N.count,tt.start+tt.count-N.start):(++pt,ft[pt]=tt)}ft.length=pt+1;let J=e.getParameter(s.UNPACK_ROW_LENGTH),K=e.getParameter(s.UNPACK_SKIP_PIXELS),mt=e.getParameter(s.UNPACK_SKIP_ROWS);e.pixelStorei(s.UNPACK_ROW_LENGTH,w.width);for(let Nt=0,N=ft.length;Nt<N;Nt++){let tt=ft[Nt],ht=Math.floor(tt.start/4),dt=Math.ceil(tt.count/4),St=ht%w.width,wt=Math.floor(ht/w.width),Vt=dt,ut=1;e.pixelStorei(s.UNPACK_SKIP_PIXELS,St),e.pixelStorei(s.UNPACK_SKIP_ROWS,wt),e.texSubImage2D(s.TEXTURE_2D,0,St,wt,Vt,ut,k,ot,w.data)}C.clearUpdateRanges(),e.pixelStorei(s.UNPACK_ROW_LENGTH,J),e.pixelStorei(s.UNPACK_SKIP_PIXELS,K),e.pixelStorei(s.UNPACK_SKIP_ROWS,mt)}}function jt(C,w,k){let ot=s.TEXTURE_2D;(w.isDataArrayTexture||w.isCompressedArrayTexture)&&(ot=s.TEXTURE_2D_ARRAY),w.isData3DTexture&&(ot=s.TEXTURE_3D);let nt=It(C,w),ft=w.source;e.bindTexture(ot,C.__webglTexture,s.TEXTURE0+k);let pt=i.get(ft);if(ft.version!==pt.__version||nt===!0){if(e.activeTexture(s.TEXTURE0+k),(typeof ImageBitmap<"u"&&w.image instanceof ImageBitmap)===!1){let ut=re.getPrimaries(re.workingColorSpace),Qt=w.colorSpace===un?null:re.getPrimaries(w.colorSpace),Bt=w.colorSpace===un||ut===Qt?s.NONE:s.BROWSER_DEFAULT_WEBGL;e.pixelStorei(s.UNPACK_FLIP_Y_WEBGL,w.flipY),e.pixelStorei(s.UNPACK_PREMULTIPLY_ALPHA_WEBGL,w.premultiplyAlpha),e.pixelStorei(s.UNPACK_COLORSPACE_CONVERSION_WEBGL,Bt)}e.pixelStorei(s.UNPACK_ALIGNMENT,w.unpackAlignment);let K=y(w.image,!1,n.maxTextureSize);K=_t(w,K);let mt=r.convert(w.format,w.colorSpace),Nt=r.convert(w.type),N=b(w.internalFormat,mt,Nt,w.normalized,w.colorSpace,w.isVideoTexture);Gt(ot,w);let tt,ht=w.mipmaps,dt=w.isVideoTexture!==!0,St=pt.__version===void 0||nt===!0,wt=ft.dataReady,Vt=M(w,K);if(w.isDepthTexture)N=_(w.format===Zi,w.type),St&&(dt?e.texStorage2D(s.TEXTURE_2D,1,N,K.width,K.height):e.texImage2D(s.TEXTURE_2D,0,N,K.width,K.height,0,mt,Nt,null));else if(w.isDataTexture)if(ht.length>0){dt&&St&&e.texStorage2D(s.TEXTURE_2D,Vt,N,ht[0].width,ht[0].height);for(let ut=0,Qt=ht.length;ut<Qt;ut++)tt=ht[ut],dt?wt&&e.texSubImage2D(s.TEXTURE_2D,ut,0,0,tt.width,tt.height,mt,Nt,tt.data):e.texImage2D(s.TEXTURE_2D,ut,N,tt.width,tt.height,0,mt,Nt,tt.data);w.generateMipmaps=!1}else dt?(St&&e.texStorage2D(s.TEXTURE_2D,Vt,N,K.width,K.height),wt&&xe(w,K,mt,Nt)):e.texImage2D(s.TEXTURE_2D,0,N,K.width,K.height,0,mt,Nt,K.data);else if(w.isCompressedTexture)if(w.isCompressedArrayTexture){dt&&St&&e.texStorage3D(s.TEXTURE_2D_ARRAY,Vt,N,ht[0].width,ht[0].height,K.depth);for(let ut=0,Qt=ht.length;ut<Qt;ut++)if(tt=ht[ut],w.format!==gi)if(mt!==null)if(dt){if(wt)if(w.layerUpdates.size>0){let Bt=sc(tt.width,tt.height,w.format,w.type);for(let At of w.layerUpdates){let ee=tt.data.subarray(At*Bt/tt.data.BYTES_PER_ELEMENT,(At+1)*Bt/tt.data.BYTES_PER_ELEMENT);e.compressedTexSubImage3D(s.TEXTURE_2D_ARRAY,ut,0,0,At,tt.width,tt.height,1,mt,ee)}}else e.compressedTexSubImage3D(s.TEXTURE_2D_ARRAY,ut,0,0,0,tt.width,tt.height,K.depth,mt,tt.data)}else e.compressedTexImage3D(s.TEXTURE_2D_ARRAY,ut,N,tt.width,tt.height,K.depth,0,tt.data,0,0);else Xt("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else dt?wt&&e.texSubImage3D(s.TEXTURE_2D_ARRAY,ut,0,0,0,tt.width,tt.height,K.depth,mt,Nt,tt.data):e.texImage3D(s.TEXTURE_2D_ARRAY,ut,N,tt.width,tt.height,K.depth,0,mt,Nt,tt.data);w.layerUpdates.size>0&&w.clearLayerUpdates()}else{dt&&St&&e.texStorage2D(s.TEXTURE_2D,Vt,N,ht[0].width,ht[0].height);for(let ut=0,Qt=ht.length;ut<Qt;ut++)tt=ht[ut],w.format!==gi?mt!==null?dt?wt&&e.compressedTexSubImage2D(s.TEXTURE_2D,ut,0,0,tt.width,tt.height,mt,tt.data):e.compressedTexImage2D(s.TEXTURE_2D,ut,N,tt.width,tt.height,0,tt.data):Xt("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):dt?wt&&e.texSubImage2D(s.TEXTURE_2D,ut,0,0,tt.width,tt.height,mt,Nt,tt.data):e.texImage2D(s.TEXTURE_2D,ut,N,tt.width,tt.height,0,mt,Nt,tt.data)}else if(w.isDataArrayTexture)if(dt){if(St&&e.texStorage3D(s.TEXTURE_2D_ARRAY,Vt,N,K.width,K.height,K.depth),wt)if(w.layerUpdates.size>0){let ut=sc(K.width,K.height,w.format,w.type);for(let Qt of w.layerUpdates){let Bt=K.data.subarray(Qt*ut/K.data.BYTES_PER_ELEMENT,(Qt+1)*ut/K.data.BYTES_PER_ELEMENT);e.texSubImage3D(s.TEXTURE_2D_ARRAY,0,0,0,Qt,K.width,K.height,1,mt,Nt,Bt)}w.clearLayerUpdates()}else e.texSubImage3D(s.TEXTURE_2D_ARRAY,0,0,0,0,K.width,K.height,K.depth,mt,Nt,K.data)}else e.texImage3D(s.TEXTURE_2D_ARRAY,0,N,K.width,K.height,K.depth,0,mt,Nt,K.data);else if(w.isData3DTexture)dt?(St&&e.texStorage3D(s.TEXTURE_3D,Vt,N,K.width,K.height,K.depth),wt&&e.texSubImage3D(s.TEXTURE_3D,0,0,0,0,K.width,K.height,K.depth,mt,Nt,K.data)):e.texImage3D(s.TEXTURE_3D,0,N,K.width,K.height,K.depth,0,mt,Nt,K.data);else if(w.isFramebufferTexture){if(St)if(dt)e.texStorage2D(s.TEXTURE_2D,Vt,N,K.width,K.height);else{let ut=K.width,Qt=K.height;for(let Bt=0;Bt<Vt;Bt++)e.texImage2D(s.TEXTURE_2D,Bt,N,ut,Qt,0,mt,Nt,null),ut>>=1,Qt>>=1}}else if(w.isHTMLTexture){if(typeof s.texElementSubImage2D=="function"){let ut=s.canvas;if(ut.getAttribute("content")!=="drawable"&&ut.setAttribute("content","drawable"),K.hasAttribute("drawable")||K.setAttribute("drawable",""),K.parentNode!==ut){ut.appendChild(K),u.add(w),ut.onpaint=ee=>{let ke=ee.changedElements;for(let Ai of u)ke.includes(Ai.image)&&(Ai.needsUpdate=!0)},ut.requestPaint();return}let Qt;try{Qt=ut.getElementImageDefaultSize(K)}catch(ee){if(ee.name!=="InvalidStateError")throw ee;ut.requestPaint();return}let Bt=Math.ceil(Qt.width),At=Math.ceil(Qt.height);if(Bt===0||At===0)return;(St||C.__width!==Bt||C.__height!==At)&&(e.texImage2D(s.TEXTURE_2D,0,s.RGBA8,Bt,At,0,s.RGBA,s.UNSIGNED_BYTE,null),C.__width=Bt,C.__height=At),s.texElementSubImage2D(s.TEXTURE_2D,0,0,0,K,{width:Bt,height:At}),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_MIN_FILTER,s.LINEAR),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_WRAP_S,s.CLAMP_TO_EDGE),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_WRAP_T,s.CLAMP_TO_EDGE)}}else if(ht.length>0){if(dt&&St){let ut=Rt(ht[0]);e.texStorage2D(s.TEXTURE_2D,Vt,N,ut.width,ut.height)}for(let ut=0,Qt=ht.length;ut<Qt;ut++)tt=ht[ut],dt?wt&&e.texSubImage2D(s.TEXTURE_2D,ut,0,0,mt,Nt,tt):e.texImage2D(s.TEXTURE_2D,ut,N,mt,Nt,tt);w.generateMipmaps=!1}else if(dt){if(St){let ut=Rt(K);e.texStorage2D(s.TEXTURE_2D,Vt,N,ut.width,ut.height)}wt&&e.texSubImage2D(s.TEXTURE_2D,0,0,0,mt,Nt,K)}else e.texImage2D(s.TEXTURE_2D,0,N,mt,Nt,K);v(w)&&w.mipmapsAutoUpdate===!0&&S(ot),pt.__version=ft.version,w.onUpdate&&w.onUpdate(w)}C.__version=w.version}function Re(C,w,k){if(w.image.length!==6)return;let ot=It(C,w),nt=w.source;e.bindTexture(s.TEXTURE_CUBE_MAP,C.__webglTexture,s.TEXTURE0+k);let ft=i.get(nt);if(nt.version!==ft.__version||ot===!0){e.activeTexture(s.TEXTURE0+k);let pt=re.getPrimaries(re.workingColorSpace),J=w.colorSpace===un?null:re.getPrimaries(w.colorSpace),K=w.colorSpace===un||pt===J?s.NONE:s.BROWSER_DEFAULT_WEBGL;e.pixelStorei(s.UNPACK_FLIP_Y_WEBGL,w.flipY),e.pixelStorei(s.UNPACK_PREMULTIPLY_ALPHA_WEBGL,w.premultiplyAlpha),e.pixelStorei(s.UNPACK_ALIGNMENT,w.unpackAlignment),e.pixelStorei(s.UNPACK_COLORSPACE_CONVERSION_WEBGL,K);let mt=w.isCompressedTexture||w.image[0].isCompressedTexture,Nt=w.image[0]&&w.image[0].isDataTexture,N=[];for(let At=0;At<6;At++)!mt&&!Nt?N[At]=y(w.image[At],!0,n.maxCubemapSize):N[At]=Nt?w.image[At].image:w.image[At],N[At]=_t(w,N[At]);let tt=N[0],ht=r.convert(w.format,w.colorSpace),dt=r.convert(w.type),St=b(w.internalFormat,ht,dt,w.normalized,w.colorSpace),wt=w.isVideoTexture!==!0,Vt=ft.__version===void 0||ot===!0,ut=nt.dataReady,Qt=M(w,tt);Gt(s.TEXTURE_CUBE_MAP,w);let Bt;if(w.isDepthTexture){if(St=_(w.format===Zi,w.type),Vt)if(wt)e.texStorage2D(s.TEXTURE_CUBE_MAP,1,St,tt.width,tt.height);else for(let At=0;At<6;At++)e.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+At,0,St,tt.width,tt.height,0,ht,dt,null)}else if(mt){wt&&Vt&&e.texStorage2D(s.TEXTURE_CUBE_MAP,Qt,St,tt.width,tt.height);for(let At=0;At<6;At++){Bt=N[At].mipmaps;for(let ee=0;ee<Bt.length;ee++){let ke=Bt[ee];w.format!==gi?ht!==null?wt?ut&&e.compressedTexSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+At,ee,0,0,ke.width,ke.height,ht,ke.data):e.compressedTexImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+At,ee,St,ke.width,ke.height,0,ke.data):Xt("WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):wt?ut&&e.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+At,ee,0,0,ke.width,ke.height,ht,dt,ke.data):e.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+At,ee,St,ke.width,ke.height,0,ht,dt,ke.data)}}}else{if(Bt=w.mipmaps,wt&&Vt){Bt.length>0&&Qt++;let At=Rt(N[0]);e.texStorage2D(s.TEXTURE_CUBE_MAP,Qt,St,At.width,At.height)}for(let At=0;At<6;At++)if(Nt){wt?ut&&e.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+At,0,0,0,N[At].width,N[At].height,ht,dt,N[At].data):e.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+At,0,St,N[At].width,N[At].height,0,ht,dt,N[At].data);for(let ee=0;ee<Bt.length;ee++){let Ai=Bt[ee].image[At].image;wt?ut&&e.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+At,ee+1,0,0,Ai.width,Ai.height,ht,dt,Ai.data):e.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+At,ee+1,St,Ai.width,Ai.height,0,ht,dt,Ai.data)}}else{wt?ut&&e.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+At,0,0,0,ht,dt,N[At]):e.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+At,0,St,ht,dt,N[At]);for(let ee=0;ee<Bt.length;ee++){let ke=Bt[ee];wt?ut&&e.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+At,ee+1,0,0,ht,dt,ke.image[At]):e.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+At,ee+1,St,ht,dt,ke.image[At])}}}v(w)&&w.mipmapsAutoUpdate===!0&&S(s.TEXTURE_CUBE_MAP),ft.__version=nt.version,w.onUpdate&&w.onUpdate(w)}C.__version=w.version}function Kt(C,w,k,ot,nt,ft){let pt=r.convert(k.format,k.colorSpace),J=r.convert(k.type),K=b(k.internalFormat,pt,J,k.normalized,k.colorSpace),mt=i.get(w),Nt=i.get(k);if(Nt.__renderTarget=w,!mt.__hasExternalTextures){let N=Math.max(1,w.width>>ft),tt=Math.max(1,w.height>>ft);nt===s.TEXTURE_3D||nt===s.TEXTURE_2D_ARRAY?e.texImage3D(nt,ft,K,N,tt,w.depth,0,pt,J,null):e.texImage2D(nt,ft,K,N,tt,0,pt,J,null)}e.bindFramebuffer(s.FRAMEBUFFER,C),it(w)?o.framebufferTexture2DMultisampleEXT(s.FRAMEBUFFER,ot,nt,Nt.__webglTexture,0,Mt(w)):(nt===s.TEXTURE_2D||nt>=s.TEXTURE_CUBE_MAP_POSITIVE_X&&nt<=s.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&s.framebufferTexture2D(s.FRAMEBUFFER,ot,nt,Nt.__webglTexture,ft),e.bindFramebuffer(s.FRAMEBUFFER,null)}function de(C,w,k){if(s.bindRenderbuffer(s.RENDERBUFFER,C),w.depthBuffer){let ot=w.depthTexture,nt=ot&&ot.isDepthTexture?ot.type:null,ft=_(w.stencilBuffer,nt),pt=w.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT;it(w)?o.renderbufferStorageMultisampleEXT(s.RENDERBUFFER,Mt(w),ft,w.width,w.height):k?s.renderbufferStorageMultisample(s.RENDERBUFFER,Mt(w),ft,w.width,w.height):s.renderbufferStorage(s.RENDERBUFFER,ft,w.width,w.height),s.framebufferRenderbuffer(s.FRAMEBUFFER,pt,s.RENDERBUFFER,C)}else{let ot=w.textures;for(let nt=0;nt<ot.length;nt++){let ft=ot[nt],pt=r.convert(ft.format,ft.colorSpace),J=r.convert(ft.type),K=b(ft.internalFormat,pt,J,ft.normalized,ft.colorSpace);it(w)?o.renderbufferStorageMultisampleEXT(s.RENDERBUFFER,Mt(w),K,w.width,w.height):k?s.renderbufferStorageMultisample(s.RENDERBUFFER,Mt(w),K,w.width,w.height):s.renderbufferStorage(s.RENDERBUFFER,K,w.width,w.height)}}s.bindRenderbuffer(s.RENDERBUFFER,null)}function ne(C,w,k){let ot=w.isWebGLCubeRenderTarget===!0;if(e.bindFramebuffer(s.FRAMEBUFFER,C),!(w.depthTexture&&w.depthTexture.isDepthTexture))throw new Error("THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.");let nt=i.get(w.depthTexture);nt.__renderTarget=w;let ft=ot?w.depthTexture.image[0]:w.depthTexture.image;(!nt.__webglTexture||ft.width!==w.width||ft.height!==w.height)&&(ft.width=w.width,ft.height=w.height,w.depthTexture.needsUpdate=!0),ot?et(w.depthTexture,0):G(w.depthTexture,0);let pt=nt.__webglTexture,J=Mt(w),K=ot?s.TEXTURE_CUBE_MAP_POSITIVE_X+k:s.TEXTURE_2D,mt=w.depthTexture.format===Zi?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT;if(w.depthTexture.format===Vi)it(w)?o.framebufferTexture2DMultisampleEXT(s.FRAMEBUFFER,mt,K,pt,0,J):s.framebufferTexture2D(s.FRAMEBUFFER,mt,K,pt,0);else if(w.depthTexture.format===Zi)it(w)?o.framebufferTexture2DMultisampleEXT(s.FRAMEBUFFER,mt,K,pt,0,J):s.framebufferTexture2D(s.FRAMEBUFFER,mt,K,pt,0);else throw new Error("THREE.WebGLTextures: Unknown depthTexture format.")}function oe(C){let w=i.get(C),k=C.isWebGLCubeRenderTarget===!0;if(w.__boundDepthTexture!==C.depthTexture){let ot=C.depthTexture;if(w.__depthDisposeCallback&&w.__depthDisposeCallback(),ot){let nt=()=>{delete w.__boundDepthTexture,delete w.__depthDisposeCallback,ot.removeEventListener("dispose",nt)};ot.addEventListener("dispose",nt),w.__depthDisposeCallback=nt}w.__boundDepthTexture=ot}if(C.depthTexture&&!w.__autoAllocateDepthBuffer)if(k)for(let ot=0;ot<6;ot++)ne(w.__webglFramebuffer[ot],C,ot);else C.texture.mipmaps.length>0?ne(w.__webglFramebuffer[0],C,0):ne(w.__webglFramebuffer,C,0);else if(k){w.__webglDepthbuffer=[];for(let ot=0;ot<6;ot++)if(e.bindFramebuffer(s.FRAMEBUFFER,w.__webglFramebuffer[ot]),w.__webglDepthbuffer[ot]===void 0)w.__webglDepthbuffer[ot]=s.createRenderbuffer(),de(w.__webglDepthbuffer[ot],C,!1);else{let nt=C.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT,ft=w.__webglDepthbuffer[ot];s.bindRenderbuffer(s.RENDERBUFFER,ft),s.framebufferRenderbuffer(s.FRAMEBUFFER,nt,s.RENDERBUFFER,ft)}}else if(C.texture.mipmaps.length>0?e.bindFramebuffer(s.FRAMEBUFFER,w.__webglFramebuffer[0]):e.bindFramebuffer(s.FRAMEBUFFER,w.__webglFramebuffer),w.__webglDepthbuffer===void 0)w.__webglDepthbuffer=s.createRenderbuffer(),de(w.__webglDepthbuffer,C,!1);else{let nt=C.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT,ft=w.__webglDepthbuffer;s.bindRenderbuffer(s.RENDERBUFFER,ft),s.framebufferRenderbuffer(s.FRAMEBUFFER,nt,s.RENDERBUFFER,ft)}e.bindFramebuffer(s.FRAMEBUFFER,null)}function we(C,w,k){let ot=i.get(C);w!==void 0&&Kt(ot.__webglFramebuffer,C,C.texture,s.COLOR_ATTACHMENT0,s.TEXTURE_2D,0),k!==void 0&&oe(C)}function q(C){let w=C.texture,k=i.get(C),ot=i.get(w);C.addEventListener("dispose",D),R(C);let nt=C.textures,ft=C.isWebGLCubeRenderTarget===!0,pt=nt.length>1;if(pt||(ot.__webglTexture===void 0&&(ot.__webglTexture=s.createTexture()),ot.__version=w.version,a.memory.textures++),ft){k.__webglFramebuffer=[];for(let J=0;J<6;J++)if(w.mipmaps.length>0){k.__webglFramebuffer[J]=[];for(let K=0;K<w.mipmaps.length;K++)k.__webglFramebuffer[J][K]=s.createFramebuffer()}else k.__webglFramebuffer[J]=s.createFramebuffer()}else{if(w.mipmaps.length>0){k.__webglFramebuffer=[];for(let J=0;J<w.mipmaps.length;J++)k.__webglFramebuffer[J]=s.createFramebuffer()}else k.__webglFramebuffer=s.createFramebuffer();if(pt)for(let J=0,K=nt.length;J<K;J++){let mt=i.get(nt[J]);mt.__webglTexture===void 0&&(mt.__webglTexture=s.createTexture(),a.memory.textures++)}if(C.samples>0&&it(C)===!1){k.__webglMultisampledFramebuffer=s.createFramebuffer(),k.__webglColorRenderbuffer=[],e.bindFramebuffer(s.FRAMEBUFFER,k.__webglMultisampledFramebuffer);for(let J=0;J<nt.length;J++){let K=nt[J];k.__webglColorRenderbuffer[J]=s.createRenderbuffer(),s.bindRenderbuffer(s.RENDERBUFFER,k.__webglColorRenderbuffer[J]);let mt=r.convert(K.format,K.colorSpace),Nt=r.convert(K.type),N=b(K.internalFormat,mt,Nt,K.normalized,K.colorSpace,C.isXRRenderTarget===!0),tt=Mt(C);s.renderbufferStorageMultisample(s.RENDERBUFFER,tt,N,C.width,C.height),s.framebufferRenderbuffer(s.FRAMEBUFFER,s.COLOR_ATTACHMENT0+J,s.RENDERBUFFER,k.__webglColorRenderbuffer[J])}s.bindRenderbuffer(s.RENDERBUFFER,null),C.depthBuffer&&(k.__webglDepthRenderbuffer=s.createRenderbuffer(),de(k.__webglDepthRenderbuffer,C,!0)),e.bindFramebuffer(s.FRAMEBUFFER,null)}}if(ft){e.bindTexture(s.TEXTURE_CUBE_MAP,ot.__webglTexture),Gt(s.TEXTURE_CUBE_MAP,w);for(let J=0;J<6;J++)if(w.mipmaps.length>0)for(let K=0;K<w.mipmaps.length;K++)Kt(k.__webglFramebuffer[J][K],C,w,s.COLOR_ATTACHMENT0,s.TEXTURE_CUBE_MAP_POSITIVE_X+J,K);else Kt(k.__webglFramebuffer[J],C,w,s.COLOR_ATTACHMENT0,s.TEXTURE_CUBE_MAP_POSITIVE_X+J,0);v(w)?S(s.TEXTURE_CUBE_MAP):w.mipmaps.length>0&&s.texParameteri(s.TEXTURE_CUBE_MAP,s.TEXTURE_MAX_LEVEL,w.mipmaps.length-1),e.unbindTexture()}else if(pt){for(let J=0,K=nt.length;J<K;J++){let mt=nt[J],Nt=i.get(mt),N=s.TEXTURE_2D;(C.isWebGL3DRenderTarget||C.isWebGLArrayRenderTarget)&&(N=C.isWebGL3DRenderTarget?s.TEXTURE_3D:s.TEXTURE_2D_ARRAY),e.bindTexture(N,Nt.__webglTexture),Gt(N,mt),Kt(k.__webglFramebuffer,C,mt,s.COLOR_ATTACHMENT0+J,N,0),v(mt)&&S(N)}e.unbindTexture()}else{let J=s.TEXTURE_2D;if((C.isWebGL3DRenderTarget||C.isWebGLArrayRenderTarget)&&(J=C.isWebGL3DRenderTarget?s.TEXTURE_3D:s.TEXTURE_2D_ARRAY),e.bindTexture(J,ot.__webglTexture),Gt(J,w),w.mipmaps.length>0)for(let K=0;K<w.mipmaps.length;K++)Kt(k.__webglFramebuffer[K],C,w,s.COLOR_ATTACHMENT0,J,K);else Kt(k.__webglFramebuffer,C,w,s.COLOR_ATTACHMENT0,J,0);v(w)?S(J):w.mipmaps.length>0&&s.texParameteri(J,s.TEXTURE_MAX_LEVEL,w.mipmaps.length-1),e.unbindTexture()}C.depthBuffer&&oe(C)}function I(C){let w=C.textures;for(let k=0,ot=w.length;k<ot;k++){let nt=w[k];if(v(nt)&&nt.mipmapsAutoUpdate===!0){let ft=A(C),pt=i.get(nt).__webglTexture;e.bindTexture(ft,pt),S(ft),e.unbindTexture()}}}let at=[];function xt(C){if(C.samples>0){if(it(C)===!1){let w=C.textures,k=C.width,ot=C.height,nt=s.COLOR_BUFFER_BIT,ft=C.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT,pt=i.get(C),J=w.length>1;if(J)for(let mt=0;mt<w.length;mt++)e.bindFramebuffer(s.FRAMEBUFFER,pt.__webglMultisampledFramebuffer),s.framebufferRenderbuffer(s.FRAMEBUFFER,s.COLOR_ATTACHMENT0+mt,s.RENDERBUFFER,null),e.bindFramebuffer(s.FRAMEBUFFER,pt.__webglFramebuffer),s.framebufferTexture2D(s.DRAW_FRAMEBUFFER,s.COLOR_ATTACHMENT0+mt,s.TEXTURE_2D,null,0);e.bindFramebuffer(s.READ_FRAMEBUFFER,pt.__webglMultisampledFramebuffer),C.texture.mipmaps.length>0?e.bindFramebuffer(s.DRAW_FRAMEBUFFER,pt.__webglFramebuffer[0]):e.bindFramebuffer(s.DRAW_FRAMEBUFFER,pt.__webglFramebuffer);for(let mt=0;mt<w.length;mt++){if(C.resolveDepthBuffer&&(C.depthBuffer&&(nt|=s.DEPTH_BUFFER_BIT),C.stencilBuffer&&C.resolveStencilBuffer&&(nt|=s.STENCIL_BUFFER_BIT)),J){s.framebufferRenderbuffer(s.READ_FRAMEBUFFER,s.COLOR_ATTACHMENT0,s.RENDERBUFFER,pt.__webglColorRenderbuffer[mt]);let Nt=i.get(w[mt]).__webglTexture;s.framebufferTexture2D(s.DRAW_FRAMEBUFFER,s.COLOR_ATTACHMENT0,s.TEXTURE_2D,Nt,0)}s.blitFramebuffer(0,0,k,ot,0,0,k,ot,nt,s.NEAREST),l===!0&&(at.length=0,at.push(s.COLOR_ATTACHMENT0+mt),C.depthBuffer&&C.storeMultisampledDepthBuffer===!1&&at.push(ft),s.invalidateFramebuffer(s.READ_FRAMEBUFFER,at))}if(e.bindFramebuffer(s.READ_FRAMEBUFFER,null),e.bindFramebuffer(s.DRAW_FRAMEBUFFER,null),J)for(let mt=0;mt<w.length;mt++){e.bindFramebuffer(s.FRAMEBUFFER,pt.__webglMultisampledFramebuffer),s.framebufferRenderbuffer(s.FRAMEBUFFER,s.COLOR_ATTACHMENT0+mt,s.RENDERBUFFER,pt.__webglColorRenderbuffer[mt]);let Nt=i.get(w[mt]).__webglTexture;e.bindFramebuffer(s.FRAMEBUFFER,pt.__webglFramebuffer),s.framebufferTexture2D(s.DRAW_FRAMEBUFFER,s.COLOR_ATTACHMENT0+mt,s.TEXTURE_2D,Nt,0)}e.bindFramebuffer(s.DRAW_FRAMEBUFFER,pt.__webglMultisampledFramebuffer)}else if(C.depthBuffer&&C.storeMultisampledDepthBuffer===!1&&l){let w=C.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT;s.invalidateFramebuffer(s.DRAW_FRAMEBUFFER,[w])}}}function Mt(C){return Math.min(n.maxSamples,C.samples)}function it(C){let w=i.get(C);return C.samples>0&&t.has("WEBGL_multisampled_render_to_texture")===!0&&w.__useRenderToTexture!==!1}function Lt(C){let w=a.render.frame;h.get(C)!==w&&(h.set(C,w),C.update())}function _t(C,w){let k=C.colorSpace,ot=C.format,nt=C.type;return C.isCompressedTexture===!0||C.isVideoTexture===!0||k!==Bn&&k!==un&&(re.getTransfer(k)===Se?(ot!==gi||nt!==pi)&&Xt("WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):Wt("WebGLTextures: Unsupported texture color space:",k)),w}function Rt(C){return typeof HTMLImageElement<"u"&&C instanceof HTMLImageElement?(c.width=C.naturalWidth||C.width,c.height=C.naturalHeight||C.height):typeof VideoFrame<"u"&&C instanceof VideoFrame?(c.width=C.displayWidth,c.height=C.displayHeight):(c.width=C.width,c.height=C.height),c}this.allocateTextureUnit=Zt,this.resetTextureUnits=$,this.getTextureUnits=gt,this.setTextureUnits=Tt,this.setTexture2D=G,this.setTexture2DArray=Y,this.setTexture3D=rt,this.setTextureCube=et,this.rebindTextures=we,this.setupRenderTarget=q,this.updateRenderTargetMipmap=I,this.updateMultisampleRenderTarget=xt,this.setupDepthRenderbuffer=oe,this.setupFrameBufferTexture=Kt,this.useMultisampledRTT=it,this.dispose=O}function gx(s,t){function e(i,n=un){let r,a=re.getTransfer(n);if(i===pi)return s.UNSIGNED_BYTE;if(i===Ua)return s.UNSIGNED_SHORT_4_4_4_4;if(i===Fa)return s.UNSIGNED_SHORT_5_5_5_1;if(i===ql)return s.UNSIGNED_INT_5_9_9_9_REV;if(i===Xl)return s.UNSIGNED_INT_10F_11F_11F_REV;if(i===Vl)return s.BYTE;if(i===Wl)return s.SHORT;if(i===Rs)return s.UNSIGNED_SHORT;if(i===Da)return s.INT;if(i===mi)return s.UNSIGNED_INT;if(i===Si)return s.FLOAT;if(i===Di)return s.HALF_FLOAT;if(i===Yl)return s.ALPHA;if(i===Zl)return s.RGB;if(i===gi)return s.RGBA;if(i===Vi)return s.DEPTH_COMPONENT;if(i===Zi)return s.DEPTH_STENCIL;if(i===Kl)return s.RED;if(i===Oa)return s.RED_INTEGER;if(i===wn)return s.RG;if(i===Ba)return s.RG_INTEGER;if(i===ka)return s.RGBA_INTEGER;if(i===cr||i===hr||i===ur||i===fr)if(a===Se)if(r=t.get("WEBGL_compressed_texture_s3tc_srgb"),r!==null){if(i===cr)return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(i===hr)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(i===ur)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(i===fr)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(r=t.get("WEBGL_compressed_texture_s3tc"),r!==null){if(i===cr)return r.COMPRESSED_RGB_S3TC_DXT1_EXT;if(i===hr)return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(i===ur)return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(i===fr)return r.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(i===za||i===Ga||i===Ha||i===Va)if(r=t.get("WEBGL_compressed_texture_pvrtc"),r!==null){if(i===za)return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(i===Ga)return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(i===Ha)return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(i===Va)return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(i===Wa||i===qa||i===Xa||i===Ya||i===Za||i===dr||i===Ka)if(r=t.get("WEBGL_compressed_texture_etc"),r!==null){if(i===Wa||i===qa)return a===Se?r.COMPRESSED_SRGB8_ETC2:r.COMPRESSED_RGB8_ETC2;if(i===Xa)return a===Se?r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:r.COMPRESSED_RGBA8_ETC2_EAC;if(i===Ya)return r.COMPRESSED_R11_EAC;if(i===Za)return r.COMPRESSED_SIGNED_R11_EAC;if(i===dr)return r.COMPRESSED_RG11_EAC;if(i===Ka)return r.COMPRESSED_SIGNED_RG11_EAC}else return null;if(i===Ja||i===$a||i===ja||i===Qa||i===to||i===eo||i===io||i===no||i===so||i===ro||i===ao||i===oo||i===lo||i===co)if(r=t.get("WEBGL_compressed_texture_astc"),r!==null){if(i===Ja)return a===Se?r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:r.COMPRESSED_RGBA_ASTC_4x4_KHR;if(i===$a)return a===Se?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:r.COMPRESSED_RGBA_ASTC_5x4_KHR;if(i===ja)return a===Se?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:r.COMPRESSED_RGBA_ASTC_5x5_KHR;if(i===Qa)return a===Se?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:r.COMPRESSED_RGBA_ASTC_6x5_KHR;if(i===to)return a===Se?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:r.COMPRESSED_RGBA_ASTC_6x6_KHR;if(i===eo)return a===Se?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:r.COMPRESSED_RGBA_ASTC_8x5_KHR;if(i===io)return a===Se?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:r.COMPRESSED_RGBA_ASTC_8x6_KHR;if(i===no)return a===Se?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:r.COMPRESSED_RGBA_ASTC_8x8_KHR;if(i===so)return a===Se?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:r.COMPRESSED_RGBA_ASTC_10x5_KHR;if(i===ro)return a===Se?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:r.COMPRESSED_RGBA_ASTC_10x6_KHR;if(i===ao)return a===Se?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:r.COMPRESSED_RGBA_ASTC_10x8_KHR;if(i===oo)return a===Se?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:r.COMPRESSED_RGBA_ASTC_10x10_KHR;if(i===lo)return a===Se?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:r.COMPRESSED_RGBA_ASTC_12x10_KHR;if(i===co)return a===Se?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:r.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(i===ho||i===uo||i===fo)if(r=t.get("EXT_texture_compression_bptc"),r!==null){if(i===ho)return a===Se?r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:r.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(i===uo)return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(i===fo)return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(i===po||i===mo||i===pr||i===go)if(r=t.get("EXT_texture_compression_rgtc"),r!==null){if(i===po)return r.COMPRESSED_RED_RGTC1_EXT;if(i===mo)return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(i===pr)return r.COMPRESSED_RED_GREEN_RGTC2_EXT;if(i===go)return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return i===qn?s.UNSIGNED_INT_24_8:s[i]!==void 0?s[i]:null}return{convert:e}}var xx=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,_x=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`,vc=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(t,e){if(this.texture===null){let i=new ir(t.texture);(t.depthNear!==e.depthNear||t.depthFar!==e.depthFar)&&(this.depthNear=t.depthNear,this.depthFar=t.depthFar),this.texture=i}}getMesh(t){if(this.texture!==null&&this.mesh===null){let e=t.cameras[0].viewport,i=new Mi({vertexShader:xx,fragmentShader:_x,uniforms:{depthColor:{value:this.texture},depthWidth:{value:e.z},depthHeight:{value:e.w}}});this.mesh=new be(new nr(20,20),i)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},yc=class extends Wi{constructor(t,e){super();let i=this,n=null,r=1,a=null,o="local-floor",l=1,c=null,h=null,u=null,f=null,m=null,g=null,x=typeof XRWebGLBinding<"u",d=new vc,p={},y=e.getContextAttributes(),v=null,S=null,A=[],b=[],_=new le,M=null,R=null,T=new ni;T.viewport=new Me;let P=new ni;P.viewport=new Me;let D=[T,P],L=new Pa,U=null,O=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(Q){let G=A[Q];return G===void 0&&(G=new ys,A[Q]=G),G.getTargetRaySpace()},this.getControllerGrip=function(Q){let G=A[Q];return G===void 0&&(G=new ys,A[Q]=G),G.getGripSpace()},this.getHand=function(Q){let G=A[Q];return G===void 0&&(G=new ys,A[Q]=G),G.getHandSpace()};function V(Q){let G=b.indexOf(Q.inputSource);if(G===-1)return;let Y=A[G];Y!==void 0&&(Y.update(Q.inputSource,Q.frame,c||a),Y.dispatchEvent({type:Q.type,data:Q.inputSource}))}function B(){n.removeEventListener("select",V),n.removeEventListener("selectstart",V),n.removeEventListener("selectend",V),n.removeEventListener("squeeze",V),n.removeEventListener("squeezestart",V),n.removeEventListener("squeezeend",V),n.removeEventListener("end",B),n.removeEventListener("inputsourceschange",j);for(let Q=0;Q<A.length;Q++){let G=b[Q];G!==null&&(b[Q]=null,A[Q].disconnect(G))}U=null,O=null,d.reset();for(let Q in p)delete p[Q];if(t.setRenderTarget(v),m=null,f=null,u=null,n=null,S=null,Zt.stop(),i.isPresenting=!1,t.setPixelRatio(M),t.setSize(_.width,_.height,!1),R!==null){let Q=R.camera;Q.fov=R.fov,Q.zoom=R.zoom,Q.updateProjectionMatrix(),R=null}i.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(Q){r=Q,i.isPresenting===!0&&Xt("WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(Q){o=Q,i.isPresenting===!0&&Xt("WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return c||a},this.setReferenceSpace=function(Q){c=Q},this.getBaseLayer=function(){return f!==null?f:m},this.getBinding=function(){return u===null&&x&&(u=new XRWebGLBinding(n,e)),u},this.getFrame=function(){return g},this.getSession=function(){return n},this.setSession=async function(Q){if(n=Q,n!==null){if(v=t.getRenderTarget(),n.addEventListener("select",V),n.addEventListener("selectstart",V),n.addEventListener("selectend",V),n.addEventListener("squeeze",V),n.addEventListener("squeezestart",V),n.addEventListener("squeezeend",V),n.addEventListener("end",B),n.addEventListener("inputsourceschange",j),y.xrCompatible!==!0&&await e.makeXRCompatible(),M=t.getPixelRatio(),t.getSize(_),x&&"createProjectionLayer"in XRWebGLBinding.prototype){let Y=null,rt=null,et=null;y.depth&&(et=y.stencil?e.DEPTH24_STENCIL8:e.DEPTH_COMPONENT24,Y=y.stencil?Zi:Vi,rt=y.stencil?qn:mi);let ct={colorFormat:e.RGBA8,depthFormat:et,scaleFactor:r};u=this.getBinding(),f=u.createProjectionLayer(ct),n.updateRenderState({layers:[f]}),t.setPixelRatio(1),t.setSize(f.textureWidth,f.textureHeight,!1),S=new $e(f.textureWidth,f.textureHeight,{format:gi,type:pi,depthTexture:new Li(f.textureWidth,f.textureHeight,rt,void 0,void 0,void 0,void 0,void 0,void 0,Y),stencilBuffer:y.stencil,colorSpace:t.outputColorSpace,samples:y.antialias?4:0,resolveDepthBuffer:f.ignoreDepthValues===!1,resolveStencilBuffer:f.ignoreDepthValues===!1,storeMultisampledDepthBuffer:f.ignoreDepthValues===!1,storeMultisampledStencilBuffer:f.ignoreDepthValues===!1})}else{let Y={antialias:y.antialias,alpha:!0,depth:y.depth,stencil:y.stencil,framebufferScaleFactor:r};m=new XRWebGLLayer(n,e,Y),n.updateRenderState({baseLayer:m}),t.setPixelRatio(1),t.setSize(m.framebufferWidth,m.framebufferHeight,!1),S=new $e(m.framebufferWidth,m.framebufferHeight,{format:gi,type:pi,colorSpace:t.outputColorSpace,stencilBuffer:y.stencil,resolveDepthBuffer:m.ignoreDepthValues===!1,resolveStencilBuffer:m.ignoreDepthValues===!1,storeMultisampledDepthBuffer:m.ignoreDepthValues===!1,storeMultisampledStencilBuffer:m.ignoreDepthValues===!1})}S.isXRRenderTarget=!0,this.setFoveation(l),c=null,a=await n.requestReferenceSpace(o),Zt.setContext(n),Zt.start(),i.isPresenting=!0,i.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(n!==null)return n.environmentBlendMode},this.getDepthTexture=function(){return d.getDepthTexture()};function j(Q){for(let G=0;G<Q.removed.length;G++){let Y=Q.removed[G],rt=b.indexOf(Y);rt>=0&&(b[rt]=null,A[rt].disconnect(Y))}for(let G=0;G<Q.added.length;G++){let Y=Q.added[G],rt=b.indexOf(Y);if(rt===-1){for(let ct=0;ct<A.length;ct++)if(ct>=b.length){b.push(Y),rt=ct;break}else if(b[ct]===null){b[ct]=Y,rt=ct;break}if(rt===-1)break}let et=A[rt];et&&et.connect(Y)}}function X(Q,G){G===null?Q.matrixWorld.copy(Q.matrix):Q.matrixWorld.multiplyMatrices(G.matrixWorld,Q.matrix),Q.matrixWorldInverse.copy(Q.matrixWorld).invert()}this.updateCamera=function(Q){if(n===null)return;let G=Q.near,Y=Q.far;d.texture!==null&&(d.depthNear>0&&(G=d.depthNear),d.depthFar>0&&(Y=d.depthFar)),L.near=P.near=T.near=G,L.far=P.far=T.far=Y,(U!==L.near||O!==L.far)&&(n.updateRenderState({depthNear:L.near,depthFar:L.far}),U=L.near,O=L.far),L.layers.mask=Q.layers.mask|6,T.layers.mask=L.layers.mask&-5,P.layers.mask=L.layers.mask&-3;let rt=Q.parent,et=L.cameras;X(L,rt);for(let ct=0;ct<et.length;ct++)X(et[ct],rt);L.projectionMatrix.copy(T.projectionMatrix),L.projectionMatrixInverse.copy(T.projectionMatrixInverse),R===null&&Q.isPerspectiveCamera&&(R={camera:Q,fov:Q.fov,zoom:Q.zoom}),$(Q,L,rt)};function $(Q,G,Y){Y===null?Q.matrix.copy(G.matrixWorld):(Q.matrix.copy(Y.matrixWorld),Q.matrix.invert(),Q.matrix.multiply(G.matrixWorld)),Q.matrix.decompose(Q.position,Q.quaternion,Q.scale),Q.updateMatrixWorld(!0),Q.projectionMatrix.copy(G.projectionMatrix),Q.projectionMatrixInverse.copy(G.projectionMatrixInverse),Q.isPerspectiveCamera&&(Q.fov=ha*2*Math.atan(1/Q.projectionMatrix.elements[5]),Q.zoom=1)}this.getCamera=function(){return L},this.getFoveation=function(){if(!(f===null&&m===null))return l},this.setFoveation=function(Q){l=Q,f!==null&&(f.fixedFoveation=Q),m!==null&&m.fixedFoveation!==void 0&&(m.fixedFoveation=Q)},this.hasDepthSensing=function(){return d.texture!==null},this.getDepthSensingMesh=function(){return d.getMesh(L)},this.getCameraTexture=function(Q){return p[Q]};let gt=null;function Tt(Q,G){if(h=G.getViewerPose(c||a),g=G,h!==null){let Y=h.views;m!==null&&(t.setRenderTargetFramebuffer(S,m.framebuffer),t.setRenderTarget(S));let rt=!1;Y.length!==L.cameras.length&&(L.cameras.length=0,rt=!0);for(let bt=0;bt<Y.length;bt++){let Gt=Y[bt],It=null;if(m!==null)It=m.getViewport(Gt);else{let xe=u.getViewSubImage(f,Gt);It=xe.viewport,bt===0&&(t.setRenderTargetTextures(S,xe.colorTexture,xe.depthStencilTexture),t.setRenderTarget(S))}let kt=D[bt];kt===void 0&&(kt=new ni,kt.layers.enable(bt),kt.viewport=new Me,D[bt]=kt),kt.matrix.fromArray(Gt.transform.matrix),kt.matrix.decompose(kt.position,kt.quaternion,kt.scale),kt.projectionMatrix.fromArray(Gt.projectionMatrix),kt.projectionMatrixInverse.copy(kt.projectionMatrix).invert(),kt.viewport.set(It.x,It.y,It.width,It.height),bt===0&&(L.matrix.copy(kt.matrix),L.matrix.decompose(L.position,L.quaternion,L.scale)),rt===!0&&L.cameras.push(kt)}let et=n.enabledFeatures;if(et&&et.includes("depth-sensing")&&n.depthUsage=="gpu-optimized"&&x){u=i.getBinding();let bt=u.getDepthInformation(Y[0]);bt&&bt.isValid&&bt.texture&&d.init(bt,n.renderState)}if(et&&et.includes("camera-access")&&x){t.state.unbindTexture(),u=i.getBinding();for(let bt=0;bt<Y.length;bt++){let Gt=Y[bt].camera;if(Gt){let It=p[Gt];It||(It=new ir,p[Gt]=It);let kt=u.getCameraImage(Gt);It.sourceTexture=kt}}}}for(let Y=0;Y<A.length;Y++){let rt=b[Y],et=A[Y];rt!==null&&et!==void 0&&et.update(rt,G,c||a)}gt&&gt(Q,G),G.detectedPlanes&&i.dispatchEvent({type:"planesdetected",data:G}),g=null}let Zt=new Nu;Zt.setAnimationLoop(Tt),this.setAnimationLoop=function(Q){gt=Q},this.dispose=function(){}}},vx=new ve,Vu=new Yt;Vu.set(-1,0,0,0,1,0,0,0,1);function yx(s,t){function e(d,p){d.matrixAutoUpdate===!0&&d.updateMatrix(),p.value.copy(d.matrix)}function i(d,p){p.color.getRGB(d.fogColor.value,ec(s)),p.isFog?(d.fogNear.value=p.near,d.fogFar.value=p.far):p.isFogExp2&&(d.fogDensity.value=p.density)}function n(d,p,y,v,S){p.isNodeMaterial?p.uniformsNeedUpdate=!1:p.isMeshBasicMaterial?r(d,p):p.isMeshLambertMaterial?(r(d,p),p.envMap&&(d.envMapIntensity.value=p.envMapIntensity)):p.isMeshToonMaterial?(r(d,p),u(d,p)):p.isMeshPhongMaterial?(r(d,p),h(d,p),p.envMap&&(d.envMapIntensity.value=p.envMapIntensity)):p.isMeshStandardMaterial?(r(d,p),f(d,p),p.isMeshPhysicalMaterial&&m(d,p,S)):p.isMeshMatcapMaterial?(r(d,p),g(d,p)):p.isMeshDepthMaterial?r(d,p):p.isMeshDistanceMaterial?(r(d,p),x(d,p)):p.isMeshNormalMaterial?r(d,p):p.isLineBasicMaterial?(a(d,p),p.isLineDashedMaterial&&o(d,p)):p.isPointsMaterial?l(d,p,y,v):p.isSpriteMaterial?c(d,p):p.isShadowMaterial?(d.color.value.copy(p.color),d.opacity.value=p.opacity):p.isShaderMaterial&&(p.uniformsNeedUpdate=!1)}function r(d,p){d.opacity.value=p.opacity,p.color&&d.diffuse.value.copy(p.color),p.emissive&&d.emissive.value.copy(p.emissive).multiplyScalar(p.emissiveIntensity),p.map&&(d.map.value=p.map,e(p.map,d.mapTransform)),p.alphaMap&&(d.alphaMap.value=p.alphaMap,e(p.alphaMap,d.alphaMapTransform)),p.bumpMap&&(d.bumpMap.value=p.bumpMap,e(p.bumpMap,d.bumpMapTransform),d.bumpScale.value=p.bumpScale,p.side===ri&&(d.bumpScale.value*=-1)),p.normalMap&&(d.normalMap.value=p.normalMap,e(p.normalMap,d.normalMapTransform),d.normalScale.value.copy(p.normalScale),p.side===ri&&d.normalScale.value.negate()),p.displacementMap&&(d.displacementMap.value=p.displacementMap,e(p.displacementMap,d.displacementMapTransform),d.displacementScale.value=p.displacementScale,d.displacementBias.value=p.displacementBias),p.emissiveMap&&(d.emissiveMap.value=p.emissiveMap,e(p.emissiveMap,d.emissiveMapTransform)),p.specularMap&&(d.specularMap.value=p.specularMap,e(p.specularMap,d.specularMapTransform)),p.alphaTest>0&&(d.alphaTest.value=p.alphaTest);let y=t.get(p),v=y.envMap,S=y.envMapRotation;v&&(d.envMap.value=v,d.envMapRotation.value.setFromMatrix4(vx.makeRotationFromEuler(S)).transpose(),v.isCubeTexture&&v.isRenderTargetTexture===!1&&d.envMapRotation.value.premultiply(Vu),d.reflectivity.value=p.reflectivity,d.ior.value=p.ior,d.refractionRatio.value=p.refractionRatio),p.lightMap&&(d.lightMap.value=p.lightMap,d.lightMapIntensity.value=p.lightMapIntensity,e(p.lightMap,d.lightMapTransform)),p.aoMap&&(d.aoMap.value=p.aoMap,d.aoMapIntensity.value=p.aoMapIntensity,e(p.aoMap,d.aoMapTransform))}function a(d,p){d.diffuse.value.copy(p.color),d.opacity.value=p.opacity,p.map&&(d.map.value=p.map,e(p.map,d.mapTransform))}function o(d,p){d.dashSize.value=p.dashSize,d.totalSize.value=p.dashSize+p.gapSize,d.scale.value=p.scale}function l(d,p,y,v){d.diffuse.value.copy(p.color),d.opacity.value=p.opacity,d.size.value=p.size*y,d.scale.value=v*.5,p.map&&(d.map.value=p.map,e(p.map,d.uvTransform)),p.alphaMap&&(d.alphaMap.value=p.alphaMap,e(p.alphaMap,d.alphaMapTransform)),p.alphaTest>0&&(d.alphaTest.value=p.alphaTest)}function c(d,p){d.diffuse.value.copy(p.color),d.opacity.value=p.opacity,d.rotation.value=p.rotation,p.map&&(d.map.value=p.map,e(p.map,d.mapTransform)),p.alphaMap&&(d.alphaMap.value=p.alphaMap,e(p.alphaMap,d.alphaMapTransform)),p.alphaTest>0&&(d.alphaTest.value=p.alphaTest)}function h(d,p){d.specular.value.copy(p.specular),d.shininess.value=Math.max(p.shininess,1e-4)}function u(d,p){p.gradientMap&&(d.gradientMap.value=p.gradientMap)}function f(d,p){d.metalness.value=p.metalness,p.metalnessMap&&(d.metalnessMap.value=p.metalnessMap,e(p.metalnessMap,d.metalnessMapTransform)),d.roughness.value=p.roughness,p.roughnessMap&&(d.roughnessMap.value=p.roughnessMap,e(p.roughnessMap,d.roughnessMapTransform)),p.envMap&&(d.envMapIntensity.value=p.envMapIntensity)}function m(d,p,y){d.ior.value=p.ior,p.diffuseRoughness>0&&(d.diffuseRoughness.value=p.diffuseRoughness,p.diffuseRoughnessMap&&(d.diffuseRoughnessMap.value=p.diffuseRoughnessMap,e(p.diffuseRoughnessMap,d.diffuseRoughnessMapTransform))),p.sheen>0&&(d.sheenColor.value.copy(p.sheenColor).multiplyScalar(p.sheen),d.sheenRoughness.value=p.sheenRoughness,p.sheenColorMap&&(d.sheenColorMap.value=p.sheenColorMap,e(p.sheenColorMap,d.sheenColorMapTransform)),p.sheenRoughnessMap&&(d.sheenRoughnessMap.value=p.sheenRoughnessMap,e(p.sheenRoughnessMap,d.sheenRoughnessMapTransform))),p.clearcoat>0&&(d.clearcoat.value=p.clearcoat,d.clearcoatRoughness.value=p.clearcoatRoughness,p.clearcoatMap&&(d.clearcoatMap.value=p.clearcoatMap,e(p.clearcoatMap,d.clearcoatMapTransform)),p.clearcoatRoughnessMap&&(d.clearcoatRoughnessMap.value=p.clearcoatRoughnessMap,e(p.clearcoatRoughnessMap,d.clearcoatRoughnessMapTransform)),p.clearcoatNormalMap&&(d.clearcoatNormalMap.value=p.clearcoatNormalMap,e(p.clearcoatNormalMap,d.clearcoatNormalMapTransform),d.clearcoatNormalScale.value.copy(p.clearcoatNormalScale),p.side===ri&&d.clearcoatNormalScale.value.negate())),p.dispersion>0&&(d.dispersion.value=p.dispersion),p.retroreflectivity>0&&(d.retroreflectivity.value=p.retroreflectivity),p.iridescence>0&&(d.iridescence.value=p.iridescence,d.iridescenceIOR.value=p.iridescenceIOR,d.iridescenceThicknessMinimum.value=p.iridescenceThicknessMinimum,d.iridescenceThicknessMaximum.value=p.iridescenceThicknessMaximum,p.iridescenceMap&&(d.iridescenceMap.value=p.iridescenceMap,e(p.iridescenceMap,d.iridescenceMapTransform)),p.iridescenceThicknessMap&&(d.iridescenceThicknessMap.value=p.iridescenceThicknessMap,e(p.iridescenceThicknessMap,d.iridescenceThicknessMapTransform))),p.transmission>0&&(d.transmission.value=p.transmission,d.transmissionSamplerMap.value=y.texture,d.transmissionSamplerSize.value.set(y.width,y.height),p.transmissionMap&&(d.transmissionMap.value=p.transmissionMap,e(p.transmissionMap,d.transmissionMapTransform)),d.thickness.value=p.thickness,p.thicknessMap&&(d.thicknessMap.value=p.thicknessMap,e(p.thicknessMap,d.thicknessMapTransform)),d.attenuationDistance.value=p.attenuationDistance,d.attenuationColor.value.copy(p.attenuationColor)),p.anisotropy>0&&(d.anisotropyVector.value.set(p.anisotropy*Math.cos(p.anisotropyRotation),p.anisotropy*Math.sin(p.anisotropyRotation)),p.anisotropyMap&&(d.anisotropyMap.value=p.anisotropyMap,e(p.anisotropyMap,d.anisotropyMapTransform))),d.specularIntensity.value=p.specularIntensity,d.specularColor.value.copy(p.specularColor),p.specularColorMap&&(d.specularColorMap.value=p.specularColorMap,e(p.specularColorMap,d.specularColorMapTransform)),p.specularIntensityMap&&(d.specularIntensityMap.value=p.specularIntensityMap,e(p.specularIntensityMap,d.specularIntensityMapTransform))}function g(d,p){p.matcap&&(d.matcap.value=p.matcap)}function x(d,p){let y=t.get(p).light;d.referencePosition.value.setFromMatrixPosition(y.matrixWorld),d.nearDistance.value=y.shadow.camera.near,d.farDistance.value=y.shadow.camera.far}return{refreshFogUniforms:i,refreshMaterialUniforms:n}}function Mx(s,t,e,i){let n={},r={};function a(y,v){let S=v.program;i.uniformBlockBinding(y,S,n[y.id])}function o(y,v){let S=n[y.id];S===void 0&&(g(y),S=l(y),n[y.id]=S,y.addEventListener("dispose",d));let A=v.program;i.updateUBOMapping(y,A);let b=t.render.frame;r[y.id]!==b&&(c(y),r[y.id]=b)}function l(y){let v=s.createBuffer(),S=y.__size,A=y.usage;return s.bindBuffer(s.UNIFORM_BUFFER,v),s.bufferData(s.UNIFORM_BUFFER,S,A),s.bindBuffer(s.UNIFORM_BUFFER,null),v}function c(y){let v=n[y.id],S=y.uniforms,A=y.__cache;s.bindBuffer(s.UNIFORM_BUFFER,v);for(let b=0,_=S.length;b<_;b++){let M=S[b];if(Array.isArray(M))for(let R=0,T=M.length;R<T;R++)h(M[R],b,R,A);else h(M,b,0,A)}s.bindBuffer(s.UNIFORM_BUFFER,null)}function h(y,v,S,A){if(f(y,v,S,A)===!0){let b=y.__offset,_=y.value;if(Array.isArray(_)){let M=0;for(let R=0;R<_.length;R++){let T=_[R],P=x(T,!0);u(T,y.__data,M),M+=P.storage/Float32Array.BYTES_PER_ELEMENT}}else u(_,y.__data,0);s.bufferSubData(s.UNIFORM_BUFFER,b,y.__data)}}function u(y,v,S){typeof y=="number"||typeof y=="boolean"?v[S]=y:y.isMatrix3?(v[S]=y.elements[0],v[S+1]=y.elements[1],v[S+2]=y.elements[2],v[S+3]=0,v[S+4]=y.elements[3],v[S+5]=y.elements[4],v[S+6]=y.elements[5],v[S+7]=0,v[S+8]=y.elements[6],v[S+9]=y.elements[7],v[S+10]=y.elements[8],v[S+11]=0):ArrayBuffer.isView(y)?v.set(y.subarray(0,v.length-S),S):y.toArray(v,S)}function f(y,v,S,A){let b=y.value,_=v+"_"+S;if(Array.isArray(b)){A[_]===void 0&&(A[_]=[]);let M=A[_],R=!1;for(let T=0;T<b.length;T++)m(b[T],M,T)===!0&&(R=!0);return R}return m(b,A,_)}function m(y,v,S){if(v[S]===void 0)return typeof y=="number"||typeof y=="boolean"?v[S]=y:ArrayBuffer.isView(y)?v[S]=y.slice():v[S]=y.clone(),!0;{let A=v[S];if(typeof y=="number"||typeof y=="boolean"){if(A!==y)return v[S]=y,!0}else{if(ArrayBuffer.isView(y))return!0;if(A.equals(y)===!1)return A.copy(y),!0}}return!1}function g(y){let v=y.uniforms,S=0,A=16;for(let _=0,M=v.length;_<M;_++){let R=Array.isArray(v[_])?v[_]:[v[_]];for(let T=0,P=R.length;T<P;T++){let D=R[T],L=Array.isArray(D.value)?D.value:[D.value],U=Array.isArray(v[_])||Array.isArray(D.value),O=S;for(let B=0,j=L.length;B<j;B++){let X=L[B],$=x(X,U),gt=S%A,Tt=gt%$.boundary,Zt=gt+Tt;S+=Tt,Zt!==0&&A-Zt<$.storage&&(S+=A-Zt),B===0&&(O=S),S+=$.storage}let V=D.type==="int"?Int32Array:D.type==="uint"?Uint32Array:Float32Array;D.__data=new V((S-O)/Float32Array.BYTES_PER_ELEMENT),D.__offset=O}}let b=S%A;return b>0&&(S+=A-b),y.__size=S,y.__cache={},this}function x(y,v){let S={boundary:0,storage:0};return typeof y=="number"||typeof y=="boolean"?(S.boundary=4,S.storage=4):y.isVector2?(S.boundary=8,S.storage=8):y.isVector3||y.isColor?(S.boundary=16,S.storage=12):y.isVector4?(S.boundary=16,S.storage=16):y.isMatrix3?(S.boundary=16,S.storage=48):y.isMatrix4?(S.boundary=16,S.storage=64):y.isTexture?Xt("WebGLRenderer: Texture samplers can not be part of an uniforms group."):ArrayBuffer.isView(y)?(S.boundary=16,S.storage=y.byteLength):Xt("WebGLRenderer: Unsupported uniform value type.",y),v===!0&&(S.boundary=16,S.storage=Math.ceil(S.storage/16)*16),S}function d(y){let v=y.target;v.removeEventListener("dispose",d),s.deleteBuffer(n[v.id]),delete n[v.id],delete r[v.id]}function p(){for(let y in n)s.deleteBuffer(n[y]);n={},r={}}return{bind:a,update:o,dispose:p}}var Sx=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]),Ki=null;function bx(){return Ki===null&&(Ki=new Ss(Sx,16,16,wn,Di),Ki.name="DFG_LUT",Ki.minFilter=si,Ki.magFilter=si,Ki.wrapS=Gi,Ki.wrapT=Gi,Ki.generateMipmaps=!1,Ki.needsUpdate=!0),Ki}var wo=class{constructor(t={}){let{canvas:e=iu(),context:i=null,depth:n=!0,stencil:r=!1,alpha:a=!1,antialias:o=!1,premultipliedAlpha:l=!0,preserveDrawingBuffer:c=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:u=!1,reversedDepthBuffer:f=!1,outputBufferType:m=pi}=t;this.isWebGLRenderer=!0;let g;if(i!==null){if(typeof WebGLRenderingContext<"u"&&i instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");g=i.getContextAttributes().alpha}else g=a;let x=m,d=new Set([ka,Ba,Oa]),p=new Set([pi,mi,Rs,qn,Ua,Fa]),y=new Uint32Array(4),v=new Int32Array(4),S={textures:[],min:[],max:[],resolution:[],intensity:[]},A=null,b=null,_=[],M=[],R=null;this.domElement=e,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=Yi,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let T=this,P=!1,D=null,L=null,U=null,O=null;this._outputColorSpace=fi;let V=0,B=0,j=null,X=-1,$=null,gt=new Me,Tt=new Me,Zt=null,Q=new me(0),G=0,Y=e.width,rt=e.height,et=1,ct=null,Ot=null,bt=new Me(0,0,Y,rt),Gt=new Me(0,0,Y,rt),It=!1,kt=new ln,xe=new xa,jt=!1,Re=!1,Kt=new ve,de=new z,ne=new Me,oe={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},we=!1;function q(){return j===null?et:1}let I=i;function at(E,F){return e.getContext(E,F)}let xt,Mt,it,Lt,_t,Rt,C,w,k,ot,nt,ft,pt,J,K,mt,Nt,N,tt,ht,dt,St,wt;try{let E={alpha:!0,depth:n,stencil:r,antialias:o,premultipliedAlpha:l,preserveDrawingBuffer:c,powerPreference:h,failIfMajorPerformanceCaveat:u};if("setAttribute"in e&&e.setAttribute("data-engine",`three.js r${"188"}`),e.addEventListener("webglcontextlost",Qt,!1),e.addEventListener("webglcontextrestored",Bt,!1),e.addEventListener("webglcontextcreationerror",At,!1),I===null){let F="webgl2";if(I=at(F,E),I===null)throw at(F)?new Error("THREE.WebGLRenderer: Error creating WebGL context with your selected attributes."):new Error("THREE.WebGLRenderer: Error creating WebGL context.")}Vt()}catch(E){throw e.removeEventListener("webglcontextlost",Qt,!1),e.removeEventListener("webglcontextrestored",Bt,!1),e.removeEventListener("webglcontextcreationerror",At,!1),Wt("WebGLRenderer: "+E.message),E}function Vt(){xt=new D0(I),xt.init(),dt=new gx(I,xt),Mt=new b0(I,xt,t,dt),it=new px(I,xt),Mt.reversedDepthBuffer&&f&&it.buffers.depth.setReversed(!0),L=I.createFramebuffer(),U=I.createFramebuffer(),O=I.createFramebuffer(),Lt=new O0(I),_t=new tx,Rt=new mx(I,xt,it,_t,Mt,dt,Lt),C=new N0(T),w=new Fd(I),St=new M0(I,w),k=new U0(I,w,Lt,St),ot=new k0(I,k,w,St,Lt),N=new B0(I,Mt,Rt),K=new w0(_t),nt=new Qg(T,C,xt,Mt,St,K),ft=new yx(T,_t),pt=new ix,J=new lx(xt),Nt=new y0(T,C,it,ot,g,l),mt=new dx(T,ot,Mt),wt=new Mx(I,Lt,Mt,it),tt=new S0(I,xt,Lt),ht=new F0(I,xt,Lt),Lt.programs=nt.programs,T.capabilities=Mt,T.extensions=xt,T.properties=_t,T.renderLists=pt,T.shadowMap=mt,T.state=it,T.info=Lt}x!==pi&&(R=new G0(x,e.width,e.height,o,n,r));let ut=new yc(T,I);this.xr=ut,this.getContext=function(){return I},this.getContextAttributes=function(){return I.getContextAttributes()},this.forceContextLoss=function(){let E=xt.get("WEBGL_lose_context");E&&E.loseContext()},this.forceContextRestore=function(){let E=xt.get("WEBGL_lose_context");E&&E.restoreContext()},this.getPixelRatio=function(){return et},this.setPixelRatio=function(E){E===void 0||E===et||(et=E,this.setSize(Y,rt,!1))},this.getSize=function(E){return E.set(Y,rt)},this.setSize=function(E,F,Z=!0){if(ut.isPresenting){Xt("WebGLRenderer: Can't change size while VR device is presenting.");return}Y=E,rt=F,e.width=Math.floor(E*et),e.height=Math.floor(F*et),Z===!0&&(e.style.width=E+"px",e.style.height=F+"px"),R!==null&&R.setSize(e.width,e.height),this.setViewport(0,0,E,F)},this.getDrawingBufferSize=function(E){return E.set(Y*et,rt*et).floor()},this.setDrawingBufferSize=function(E,F,Z){Y=E,rt=F,et=Z,e.width=Math.floor(E*Z),e.height=Math.floor(F*Z),R!==null&&R.setSize(e.width,e.height),this.setViewport(0,0,E,F)},this.setEffects=function(E){if(x===pi){Wt("WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.");return}if(E){for(let F=0;F<E.length;F++)if(E[F].isOutputPass===!0){Xt("WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.");break}}R.setEffects(E||[])},this.getCurrentViewport=function(E){return E.copy(gt)},this.getViewport=function(E){return E.copy(bt)},this.setViewport=function(E,F,Z,H){E.isVector4?bt.set(E.x,E.y,E.z,E.w):bt.set(E,F,Z,H),it.viewport(gt.copy(bt).multiplyScalar(q()).round())},this.getScissor=function(E){return E.copy(Gt)},this.setScissor=function(E,F,Z,H){E.isVector4?Gt.set(E.x,E.y,E.z,E.w):Gt.set(E,F,Z,H),it.scissor(Tt.copy(Gt).multiplyScalar(q()).round())},this.getScissorTest=function(){return It},this.setScissorTest=function(E){it.setScissorTest(It=E)},this.setOpaqueSort=function(E){ct=E},this.setTransparentSort=function(E){Ot=E},this.getClearColor=function(E){return E.copy(Nt.getClearColor())},this.setClearColor=function(){Nt.setClearColor(...arguments)},this.getClearAlpha=function(){return Nt.getClearAlpha()},this.setClearAlpha=function(){Nt.setClearAlpha(...arguments)},this.clear=function(E=!0,F=!0,Z=!0){let H=0;if(E){let W=!1;if(j!==null){let vt=j.texture.format;W=d.has(vt)}if(W){let vt=j.texture.type,Dt=p.has(vt),yt=Nt.getClearColor(),Ct=Nt.getClearAlpha(),zt=yt.r,qt=yt.g,ce=yt.b;Dt?(y[0]=zt,y[1]=qt,y[2]=ce,y[3]=Ct,I.clearBufferuiv(I.COLOR,0,y)):(v[0]=zt,v[1]=qt,v[2]=ce,v[3]=Ct,I.clearBufferiv(I.COLOR,0,v))}else H|=I.COLOR_BUFFER_BIT}F&&(H|=I.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0)),Z&&(H|=I.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),H!==0&&I.clear(H)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(E){E.setRenderer(this),D=E},this.dispose=function(){e.removeEventListener("webglcontextlost",Qt,!1),e.removeEventListener("webglcontextrestored",Bt,!1),e.removeEventListener("webglcontextcreationerror",At,!1),R!==null&&R.dispose(),Nt.dispose(),pt.dispose(),J.dispose(),Rt.dispose(),_t.dispose(),C.dispose(),ot.dispose(),k.dispose(),St.dispose(),wt.dispose(),nt.dispose(),ut.dispose(),ut.removeEventListener("sessionstart",Vc),ut.removeEventListener("sessionend",Wc),In.stop()};function Qt(E){E.preventDefault(),Zs("WebGLRenderer: Context Lost."),P=!0}function Bt(){Zs("WebGLRenderer: Context Restored."),P=!1;let E=Lt.autoReset,F=mt.enabled,Z=mt.autoUpdate,H=mt.needsUpdate,W=mt.type;Vt(),Lt.autoReset=E,mt.enabled=F,mt.autoUpdate=Z,mt.needsUpdate=H,mt.type=W}function At(E){Wt("WebGLRenderer: A WebGL context could not be created. Reason: ",E.statusMessage)}function ee(E){let F=E.target;F.removeEventListener("dispose",ee),ke(F)}function ke(E){Ai(E),_t.remove(E)}function Ai(E){let F=_t.get(E).programs;F!==void 0&&(F.forEach(function(Z){nt.releaseProgram(Z)}),(E.isShaderMaterial||E.isNodeMaterial)&&nt.releaseShaderCache(E))}this.renderBufferDirect=function(E,F,Z,H,W,vt){F===null&&(F=oe);let Dt=W.isMesh&&W.matrixWorld.determinantAffine()<0,yt=Kf(E,F,Z,H,W);it.setMaterial(H,Dt);let Ct=Z.index,zt=1;if(H.wireframe===!0){if(Ct=k.getWireframeAttribute(Z),Ct===void 0)return;zt=2}let qt=Z.drawRange,ce=Z.attributes.position,Ft=qt.start*zt,se=(qt.start+qt.count)*zt;vt!==null&&(Ft=Math.max(Ft,vt.start*zt),se=Math.min(se,(vt.start+vt.count)*zt)),Ct!==null?(Ft=Math.max(Ft,0),se=Math.min(se,Ct.count)):ce!=null&&(Ft=Math.max(Ft,0),se=Math.min(se,ce.count));let De=se-Ft;if(De<0||De===1/0)return;St.setup(W,H,yt,Z,Ct);let Ce,Ee=tt;if(Ct!==null&&(Ce=w.get(Ct),Ee=ht,Ee.setIndex(Ce)),W.isMesh)H.wireframe===!0?(it.setLineWidth(H.wireframeLinewidth*q()),Ee.setMode(I.LINES)):Ee.setMode(I.TRIANGLES);else if(W.isLine){let Ye=H.linewidth;Ye===void 0&&(Ye=1),it.setLineWidth(Ye*q()),W.isLineSegments?Ee.setMode(I.LINES):W.isLineLoop?Ee.setMode(I.LINE_LOOP):Ee.setMode(I.LINE_STRIP)}else W.isPoints?Ee.setMode(I.POINTS):W.isSprite&&Ee.setMode(I.TRIANGLES);if(W.isBatchedMesh)if(xt.get("WEBGL_multi_draw"))Ee.renderMultiDraw(W._multiDrawStarts,W._multiDrawCounts,W._multiDrawCount);else{let Ye=W._multiDrawStarts,Ut=W._multiDrawCounts,ei=W._multiDrawCount,_e=Ct?w.get(Ct).bytesPerElement:1,Pn=_t.get(H).currentProgram.getUniforms();for(let Ze=0;Ze<ei;Ze++)Pn.setValue(I,"_gl_DrawID",Ze),Ee.render(Ye[Ze]/_e,Ut[Ze])}else if(W.isInstancedMesh)Ee.renderInstances(Ft,De,W.count);else if(Z.isInstancedBufferGeometry){let Ye=Z._maxInstanceCount!==void 0?Z._maxInstanceCount:1/0,Ut=Math.min(Z.instanceCount,Ye);Ee.renderInstances(Ft,De,Ut)}else Ee.render(Ft,De)};function Hc(E,F,Z,H){D!==null&&E.isNodeMaterial&&D.setObject(H,E),jt===!0&&K.setState(E,Z,!1),E.transparent===!0&&E.side===je&&E.forceSinglePass===!1?(E.side=ri,E.needsUpdate=!0,ks(E,F,H),E.side=Ni,E.needsUpdate=!0,ks(E,F,H),E.side=je):ks(E,F,H)}this.compile=function(E,F,Z=null){Z===null&&(Z=E),D!==null&&D.renderStart(E,F,Z),b=J.get(Z),b.init(F),M.push(b),Z.traverseVisible(function(W){W.isLight&&W.layers.test(F.layers)&&(b.pushLight(W),W.castShadow&&b.pushShadow(W))}),E!==Z&&E.traverseVisible(function(W){W.isLight&&W.layers.test(F.layers)&&(b.pushLight(W),W.castShadow&&b.pushShadow(W))}),b.setupLights(),D!==null&&D.updateLights(b.state.lightsArray),Re=this.localClippingEnabled,jt=K.init(this.clippingPlanes,Re),jt===!0&&K.setGlobalState(this.clippingPlanes,F),D!==null&&mt.render(b.state.shadowsArray,Z,F);let H=new Set;return E.traverse(function(W){if(!(W.isMesh||W.isPoints||W.isLine||W.isSprite))return;let vt=W.material;if(vt)if(Array.isArray(vt))for(let Dt=0;Dt<vt.length;Dt++){let yt=vt[Dt];Hc(yt,Z,F,W),H.add(yt)}else Hc(vt,Z,F,W),H.add(vt)}),b=M.pop(),D!==null&&D.renderEnd(),H},this.compileAsync=function(E,F,Z=null){let H=this.compile(E,F,Z);return new Promise(W=>{function vt(){if(H.forEach(function(Dt){let Ct=_t.get(Dt).currentProgram;(Ct===void 0||Ct.isReady())&&H.delete(Dt)}),H.size===0){W(E);return}setTimeout(vt,10)}xt.get("KHR_parallel_shader_compile")!==null?vt():setTimeout(vt,10)})};let $o=null;function Yf(E){$o&&$o(E)}function Vc(){In.stop()}function Wc(){In.start()}let In=new Nu;In.setAnimationLoop(Yf),typeof self<"u"&&In.setContext(self),this.setAnimationLoop=function(E){$o=E,ut.setAnimationLoop(E),E===null?In.stop():In.start()},ut.addEventListener("sessionstart",Vc),ut.addEventListener("sessionend",Wc),this.render=function(E,F){if(F!==void 0&&F.isCamera!==!0){Wt("WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(P===!0)return;D!==null&&D.renderStart(E,F);let Z=ut.enabled===!0&&ut.isPresenting===!0,H=R!==null&&(j===null||Z)&&R.begin(T,j);if(E.matrixWorldAutoUpdate===!0&&E.updateMatrixWorld(),F.parent===null&&F.matrixWorldAutoUpdate===!0&&F.updateMatrixWorld(),ut.enabled===!0&&ut.isPresenting===!0&&(R===null||R.isCompositing()===!1)&&(ut.cameraAutoUpdate===!0&&ut.updateCamera(F),F=ut.getCamera()),E.isScene===!0&&E.onBeforeRender(T,E,F,j),b=J.get(E,M.length),b.init(F),b.state.textureUnits=Rt.getTextureUnits(),M.push(b),Kt.multiplyMatrices(F.projectionMatrix,F.matrixWorldInverse),F.isArrayCamera?xe.setFromArrayCamera(F):kt.setFromProjectionMatrix(Kt,vi,F.reversedDepth),Re=this.localClippingEnabled,jt=K.init(this.clippingPlanes,Re),A=pt.get(E,_.length),A.init(),_.push(A),this.info.render.frame++,ut.enabled===!0&&ut.isPresenting===!0){let Dt=T.xr.getDepthSensingMesh();Dt!==null&&jo(Dt,F,-1/0,T.sortObjects)}jo(E,F,0,T.sortObjects),A.finish(),D!==null&&D.updateLights(b.state.lightsArray),T.sortObjects===!0&&A.sort(ct,Ot),we=ut.enabled===!1||ut.isPresenting===!1||ut.hasDepthSensing()===!1,we&&Nt.addToRenderList(A,E),this.info.autoReset===!0&&this.info.reset(),jt===!0&&K.beginShadows();let W=b.state.shadowsArray;if(mt.render(W,E,F),jt===!0&&K.endShadows(),(H&&R.hasRenderPass())===!1){let Dt=A.opaque,yt=A.transmissive;if(b.setupLights(),F.isArrayCamera){let Ct=F.cameras;if(yt.length>0)for(let zt=0,qt=Ct.length;zt<qt;zt++){let ce=Ct[zt];Xc(Dt,yt,E,ce)}we&&Nt.render(E);for(let zt=0,qt=Ct.length;zt<qt;zt++){let ce=Ct[zt];qc(A,E,ce,ce.viewport)}}else yt.length>0&&Xc(Dt,yt,E,F),we&&Nt.render(E),qc(A,E,F)}j!==null&&B===0&&(Rt.updateMultisampleRenderTarget(j),Rt.updateRenderTargetMipmap(j)),H&&R.end(T),E.isScene===!0&&E.onAfterRender(T,E,F),St.resetDefaultState(),X=-1,$=null,M.pop(),M.length>0?(b=M[M.length-1],Rt.setTextureUnits(b.state.textureUnits),jt===!0&&K.setGlobalState(T.clippingPlanes,b.state.camera)):b=null,_.pop(),_.length>0?A=_[_.length-1]:A=null,D!==null&&D.renderEnd()};function jo(E,F,Z,H){if(E.visible===!1)return;if(E.layers.test(F.layers)){if(E.isGroup)Z=E.renderOrder;else if(E.isLOD)E.autoUpdate===!0&&E.update(F);else if(E.isLight)b.pushLight(E),E.castShadow&&b.pushShadow(E);else if(E.isSprite){let Dt=F.isArrayCamera?xe:kt;if(!E.frustumCulled||E.intersectsFrustum(Dt)){H&&ne.setFromMatrixPosition(E.matrixWorld).applyMatrix4(Kt);let yt=ot.update(E),Ct=E.material;Ct.visible&&A.push(E,yt,Ct,Z,ne.z,null,F)}}else if(E.isMesh||E.isLine||E.isPoints){let Dt=F.isArrayCamera?xe:kt;if(!E.frustumCulled||E.intersectsFrustum(Dt)){let yt=ot.update(E),Ct=E.material;if(H&&(E.boundingSphere!==void 0?(E.boundingSphere===null&&E.computeBoundingSphere(),ne.copy(E.boundingSphere.center)):(yt.boundingSphere===null&&yt.computeBoundingSphere(),ne.copy(yt.boundingSphere.center)),ne.applyMatrix4(E.matrixWorld).applyMatrix4(Kt)),Array.isArray(Ct)){let zt=yt.groups;for(let qt=0,ce=zt.length;qt<ce;qt++){let Ft=zt[qt],se=Ct[Ft.materialIndex];se&&se.visible&&A.push(E,yt,se,Z,ne.z,Ft,F)}}else Ct.visible&&A.push(E,yt,Ct,Z,ne.z,null,F)}}}let vt=E.children;for(let Dt=0,yt=vt.length;Dt<yt;Dt++)jo(vt[Dt],F,Z,H)}function qc(E,F,Z,H){let{opaque:W,transmissive:vt,transparent:Dt}=E;b.setupLightsView(Z),jt===!0&&K.setGlobalState(T.clippingPlanes,Z),H&&it.viewport(gt.copy(H)),W.length>0&&Er(W,F,Z),vt.length>0&&Er(vt,F,Z),Dt.length>0&&Er(Dt,F,Z),it.buffers.depth.setTest(!0),it.buffers.depth.setMask(!0),it.buffers.color.setMask(!0),it.setPolygonOffset(!1)}function Xc(E,F,Z,H){if((Z.isScene===!0?Z.overrideMaterial:null)!==null)return;if(b.state.transmissionRenderTarget[H.id]===void 0){let Ft=xt.has("EXT_color_buffer_half_float")||xt.has("EXT_color_buffer_float");b.state.transmissionRenderTarget[H.id]=new $e(1,1,{generateMipmaps:!0,type:Ft?Di:pi,minFilter:Wn,samples:Math.max(4,Mt.samples),stencilBuffer:r,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:re.workingColorSpace})}let vt=b.state.transmissionRenderTarget[H.id],Dt=H.viewport||gt;vt.setSize(Dt.z*T.transmissionResolutionScale,Dt.w*T.transmissionResolutionScale);let yt=T.getRenderTarget(),Ct=T.getActiveCubeFace(),zt=T.getActiveMipmapLevel();T.setRenderTarget(vt),T.getClearColor(Q),G=T.getClearAlpha(),G<1&&T.setClearColor(16777215,.5),T.clear(),we&&Nt.render(Z);let qt=T.toneMapping;T.toneMapping=Yi;let ce=H.viewport;if(H.viewport!==void 0&&(H.viewport=void 0),b.setupLightsView(H),jt===!0&&K.setGlobalState(T.clippingPlanes,H),Er(E,Z,H),Rt.updateMultisampleRenderTarget(vt),Rt.updateRenderTargetMipmap(vt),xt.has("WEBGL_multisampled_render_to_texture")===!1){let Ft=!1;for(let se=0,De=F.length;se<De;se++){let Ce=F[se],{object:Ee,geometry:Ye,material:Ut,group:ei}=Ce;if(Ut.side===je&&Ee.layers.test(H.layers)){let _e=Ut.side;Ut.side=ri,Ut.needsUpdate=!0,Yc(Ee,Z,H,Ye,Ut,ei),Ut.side=_e,Ut.needsUpdate=!0,Ft=!0}}Ft===!0&&(Rt.updateMultisampleRenderTarget(vt),Rt.updateRenderTargetMipmap(vt))}T.setRenderTarget(yt,Ct,zt),T.setClearColor(Q,G),ce!==void 0&&(H.viewport=ce),T.toneMapping=qt}function Er(E,F,Z){let H=F.isScene===!0?F.overrideMaterial:null;for(let W=0,vt=E.length;W<vt;W++){let Dt=E[W],{object:yt,geometry:Ct,group:zt}=Dt,qt=Dt.material;qt.allowOverride===!0&&H!==null&&(qt=H),yt.layers.test(Z.layers)&&Yc(yt,F,Z,Ct,qt,zt)}}function Yc(E,F,Z,H,W,vt){D!==null&&W.isNodeMaterial&&D.setObject(E,W),E.onBeforeRender(T,F,Z,H,W,vt),E.modelViewMatrix.multiplyMatrices(Z.matrixWorldInverse,E.matrixWorld),E.normalMatrix.getNormalMatrix(E.modelViewMatrix),W.onBeforeRender(T,F,Z,H,E,vt),W.transparent===!0&&W.side===je&&W.forceSinglePass===!1?(W.side=ri,W.needsUpdate=!0,T.renderBufferDirect(Z,F,H,W,E,vt),W.side=Ni,W.needsUpdate=!0,T.renderBufferDirect(Z,F,H,W,E,vt),W.side=je):T.renderBufferDirect(Z,F,H,W,E,vt),E.onAfterRender(T,F,Z,H,W,vt)}function Zc(E){let F=0;for(let Z of E)Z.texture!==null&&F++;return F}function ks(E,F,Z){F.isScene!==!0&&(F=oe);let H=_t.get(E),W=b.state.lights,vt=b.state.shadowsArray,Dt=W.state.version,yt=nt.getParameters(E,W.state,vt,F,Z,b.state.lightProbeGridArray),Ct=nt.getProgramCacheKey(yt),zt=H.programs;H.environment=E.isMeshStandardMaterial||E.isMeshLambertMaterial||E.isMeshPhongMaterial?F.environment:null,H.fog=F.fog;let qt=E.isMeshStandardMaterial||E.isMeshLambertMaterial&&!E.envMap||E.isMeshPhongMaterial&&!E.envMap;H.envMap=C.get(E.envMap||H.environment,qt),H.envMapRotation=H.environment!==null&&E.envMap===null?F.environmentRotation:E.envMapRotation,zt===void 0&&(E.addEventListener("dispose",ee),zt=new Map,H.programs=zt,H.programVariants=new Map);let ce=zt.get(Ct);if(ce!==void 0){if(H.currentProgram===ce&&H.lightsStateVersion===Dt)return Jc(E,yt),ce}else yt.uniforms=nt.getUniforms(E),D!==null&&E.isNodeMaterial&&D.build(E,Z,yt),E.onBeforeCompile(yt,T),ce=nt.acquireProgram(yt,Ct),zt.set(Ct,ce),H.uniforms=yt.uniforms;let Ft=H.uniforms;return(!E.isShaderMaterial&&!E.isRawShaderMaterial||E.clipping===!0)&&(Ft.clippingPlanes=K.uniform),Jc(E,yt),H.needsLights=$f(E),H.lightsStateVersion=Dt,H.needsLights&&(Ft.ambientLightColor.value=W.state.ambient,Ft.sunLights.value=W.state.sun,Ft.sunLightShadows.value=W.state.sunShadow,Ft.directionalLights.value=W.state.directional,Ft.directionalLightShadows.value=W.state.directionalShadow,Ft.spotLights.value=W.state.spot,Ft.spotLightShadows.value=W.state.spotShadow,Ft.rectAreaLights.value=W.state.rectArea,Ft.ltc_1.value=W.state.rectAreaLTC1,Ft.ltc_2.value=W.state.rectAreaLTC2,Ft.pointLights.value=W.state.point,Ft.pointLightShadows.value=W.state.pointShadow,Ft.hemisphereLights.value=W.state.hemi,Ft.sunShadowMatrix.value=W.state.sunShadowMatrix,Ft.sunShadowCascade.value=W.state.sunShadowCascade,Ft.directionalShadowMatrix.value=W.state.directionalShadowMatrix,Ft.spotLightMatrix.value=W.state.spotLightMatrix,Ft.spotLightMap.value=W.state.spotLightMap,Ft.pointShadowMatrix.value=W.state.pointShadowMatrix),H.numLightProbeGrids=Zc(b.state.lightProbeGridArray),H.currentProgram=ce,H.uniformsList=null,ce}function Zf(E,F,Z,H,W){let vt=_t.get(E),Dt=vt.currentProgram.id+","+H+","+W,yt=vt.programVariants.get(Dt);return yt===void 0?(yt=ks(E,F,Z),vt.programVariants.set(Dt,yt)):(vt.currentProgram=yt,vt.uniformsList=null,vt.outputColorSpace=H,vt.toneMapping=W),yt}function Kc(E){if(E.uniformsList===null){let F=E.currentProgram.getUniforms();E.uniformsList=Cs.seqWithValue(F.seq,E.uniforms)}return E.uniformsList}function Jc(E,F){let Z=_t.get(E);Z.outputColorSpace=F.outputColorSpace,Z.batching=F.batching,Z.batchingColor=F.batchingColor,Z.instancing=F.instancing,Z.instancingColor=F.instancingColor,Z.instancingMorph=F.instancingMorph,Z.skinning=F.skinning,Z.morphTargets=F.morphTargets,Z.morphNormals=F.morphNormals,Z.morphColors=F.morphColors,Z.morphTargetsCount=F.morphTargetsCount,Z.numClippingPlanes=F.numClippingPlanes,Z.numIntersection=F.numClipIntersection,Z.vertexAlphas=F.vertexAlphas,Z.vertexTangents=F.vertexTangents,Z.toneMapping=F.toneMapping}function Kf(E,F,Z,H,W){F.isScene!==!0&&(F=oe),Rt.resetTextureUnits();let vt=F.fog,Dt=H.isMeshStandardMaterial||H.isMeshLambertMaterial||H.isMeshPhongMaterial?F.environment:null,yt=j===null?T.outputColorSpace:j.isXRRenderTarget===!0?j.texture.colorSpace:re.workingColorSpace,Ct=H.isMeshStandardMaterial||H.isMeshLambertMaterial&&!H.envMap||H.isMeshPhongMaterial&&!H.envMap,zt=C.get(H.envMap||Dt,Ct),qt=H.vertexColors===!0&&!!Z.attributes.color&&Z.attributes.color.itemSize===4,ce=!!Z.attributes.tangent&&(!!H.normalMap||H.anisotropy>0),Ft=!!Z.morphAttributes.position,se=!!Z.morphAttributes.normal,De=!!Z.morphAttributes.color,Ce=Yi;H.toneMapped&&(j===null||j.isXRRenderTarget===!0)&&(Ce=T.toneMapping);let Ee=Z.morphAttributes.position||Z.morphAttributes.normal||Z.morphAttributes.color,Ye=Ee!==void 0?Ee.length:0,Ut=_t.get(H),ei=b.state.lights;if(jt===!0&&(Re===!0||E!==$)){let Ie=E===$&&H.id===X;K.setState(H,E,Ie)}let _e=!1,Pn=!1;H.version===Ut.__version?Ut.needsLights&&Ut.lightsStateVersion!==ei.state.version||W.isBatchedMesh&&Ut.batching===!1||!W.isBatchedMesh&&Ut.batching===!0||W.isBatchedMesh&&Ut.batchingColor===!0&&W._colorsTexture===null||W.isBatchedMesh&&Ut.batchingColor===!1&&W._colorsTexture!==null||W.isInstancedMesh&&Ut.instancing===!1||!W.isInstancedMesh&&Ut.instancing===!0||W.isSkinnedMesh&&Ut.skinning===!1||!W.isSkinnedMesh&&Ut.skinning===!0||W.isInstancedMesh&&Ut.instancingColor===!0&&W.instanceColor===null||W.isInstancedMesh&&Ut.instancingColor===!1&&W.instanceColor!==null||W.isInstancedMesh&&Ut.instancingMorph===!0&&W.morphTexture===null||W.isInstancedMesh&&Ut.instancingMorph===!1&&W.morphTexture!==null||Ut.envMap!==zt||H.fog===!0&&Ut.fog!==vt||Ut.numClippingPlanes!==void 0&&(Ut.numClippingPlanes!==K.numPlanes||Ut.numIntersection!==K.numIntersection)||Ut.vertexAlphas!==qt||Ut.vertexTangents!==ce||Ut.morphTargets!==Ft||Ut.morphNormals!==se||Ut.morphColors!==De||Ut.morphTargetsCount!==Ye||Ut.numLightProbeGrids!==Zc(b.state.lightProbeGridArray)?_e=!0:(Ut.outputColorSpace!==yt||Ut.toneMapping!==Ce)&&(Pn=!0):(_e=!0,Ut.__version=H.version);let Ze=Ut.currentProgram;(_e===!0||Pn===!0)&&(Ze=Pn===!0?Zf(H,F,W,yt,Ce):ks(H,F,W),D&&H.isNodeMaterial&&D.onUpdateProgram(H,Ze,Ut));let Tr=!1,mn=!1,Ln=!1,pe=Ze.getUniforms(),qe=Ut.uniforms;if(it.useProgram(Ze.program)&&(Tr=!0,mn=!0,Ln=!0),H.id!==X&&(X=H.id,mn=!0),Tr||$!==E){it.buffers.depth.getReversed()&&E.reversedDepth!==!0&&(E._reversedDepth=!0,E.updateProjectionMatrix()),pe.setValue(I,"projectionMatrix",E.projectionMatrix),pe.setValue(I,"viewMatrix",E.matrixWorldInverse);let Ge=pe.map.cameraPosition;Ge!==void 0&&Ge.setValue(I,de.setFromMatrixPosition(E.matrixWorld)),Mt.logarithmicDepthBuffer&&pe.setValue(I,"logDepthBufFC",2/(Math.log(E.far+1)/Math.LN2)),(H.isMeshPhongMaterial||H.isMeshToonMaterial||H.isMeshLambertMaterial||H.isMeshBasicMaterial||H.isMeshStandardMaterial||H.isShaderMaterial)&&pe.setValue(I,"isOrthographic",E.isOrthographicCamera===!0),$!==E&&($=E,mn=!0,Ln=!0)}if(Ut.needsLights&&(ei.state.sunShadowMap.length>0&&pe.setValue(I,"sunShadowMap",ei.state.sunShadowMap,Rt),ei.state.directionalShadowMap.length>0&&pe.setValue(I,"directionalShadowMap",ei.state.directionalShadowMap,Rt),ei.state.spotShadowMap.length>0&&pe.setValue(I,"spotShadowMap",ei.state.spotShadowMap,Rt),ei.state.pointShadowMap.length>0&&pe.setValue(I,"pointShadowMap",ei.state.pointShadowMap,Rt)),W.isSkinnedMesh){pe.setOptional(I,W,"bindMatrix"),pe.setOptional(I,W,"bindMatrixInverse");let Ie=W.skeleton;Ie&&(Ie.boneTexture===null&&Ie.computeBoneTexture(),pe.setValue(I,"boneTexture",Ie.boneTexture,Rt))}W.isBatchedMesh&&(pe.setOptional(I,W,"batchingTexture"),pe.setValue(I,"batchingTexture",W._matricesTexture,Rt),pe.setOptional(I,W,"batchingIdTexture"),pe.setValue(I,"batchingIdTexture",W._indirectTexture,Rt),pe.setOptional(I,W,"batchingColorTexture"),W._colorsTexture!==null&&pe.setValue(I,"batchingColorTexture",W._colorsTexture,Rt));let Ei=Z.morphAttributes;if((Ei.position!==void 0||Ei.normal!==void 0||Ei.color!==void 0)&&N.update(W,Z,Ze),(mn||Ut.receiveShadow!==W.receiveShadow)&&(Ut.receiveShadow=W.receiveShadow,pe.setValue(I,"receiveShadow",W.receiveShadow)),(H.isMeshStandardMaterial||H.isMeshLambertMaterial||H.isMeshPhongMaterial)&&H.envMap===null&&F.environment!==null&&(qe.envMapIntensity.value=F.environmentIntensity),qe.dfgLUT!==void 0&&(qe.dfgLUT.value=bx()),mn){if(pe.setValue(I,"toneMappingExposure",T.toneMappingExposure),Ut.needsLights&&Jf(qe,Ln),vt&&H.fog===!0&&ft.refreshFogUniforms(qe,vt),ft.refreshMaterialUniforms(qe,H,et,rt,b.state.transmissionRenderTarget[E.id]),Ut.needsLights&&Ut.numLightProbeGrids>0){let Ie=S,Ge=0;for(let Bi of b.state.lightProbeGridArray)Bi.texture!==null&&(Ie.textures[Ge]=Bi.texture,Ie.min[Ge]=Bi.boundingBox.min,Ie.max[Ge]=Bi.boundingBox.max,Ie.resolution[Ge]=Bi.resolution,Ie.intensity[Ge]=Bi.intensity,Ge++);for(let Bi in Ie)Ie[Bi].length=Ge;qe.probesSH.value=Ie.textures,qe.probesMin.value=Ie.min,qe.probesMax.value=Ie.max,qe.probesResolution.value=Ie.resolution,qe.probesIntensity.value=Ie.intensity}Cs.upload(I,Kc(Ut),qe,Rt)}if(H.isShaderMaterial&&H.uniformsNeedUpdate===!0&&(Cs.upload(I,Kc(Ut),qe,Rt),H.uniformsNeedUpdate=!1),H.isSpriteMaterial&&pe.setValue(I,"center",W.center),pe.setValue(I,"modelViewMatrix",W.modelViewMatrix),pe.setValue(I,"normalMatrix",W.normalMatrix),pe.setValue(I,"modelMatrix",W.matrixWorld),H.uniformsGroups!==void 0){let Ie=H.uniformsGroups;for(let Ge=0,Bi=Ie.length;Ge<Bi;Ge++){let jc=Ie[Ge];wt.update(jc,Ze),wt.bind(jc,Ze)}}return Ze}function Jf(E,F){E.ambientLightColor.needsUpdate=F,E.sunLights.needsUpdate=F,E.sunLightShadows.needsUpdate=F,E.directionalLights.needsUpdate=F,E.directionalLightShadows.needsUpdate=F,E.pointLights.needsUpdate=F,E.pointLightShadows.needsUpdate=F,E.spotLights.needsUpdate=F,E.spotLightShadows.needsUpdate=F,E.rectAreaLights.needsUpdate=F,E.hemisphereLights.needsUpdate=F}function $f(E){return E.isMeshLambertMaterial||E.isMeshToonMaterial||E.isMeshPhongMaterial||E.isMeshStandardMaterial||E.isShadowMaterial||E.isShaderMaterial&&E.lights===!0}this.getActiveCubeFace=function(){return V},this.getActiveMipmapLevel=function(){return B},this.getRenderTarget=function(){return j},this.setRenderTargetTextures=function(E,F,Z){let H=_t.get(E);H.__autoAllocateDepthBuffer=E.resolveDepthBuffer===!1,H.__autoAllocateDepthBuffer===!1&&(H.__useRenderToTexture=!1),_t.get(E.texture).__webglTexture=F,_t.get(E.depthTexture).__webglTexture=H.__autoAllocateDepthBuffer?void 0:Z,H.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(E,F){let Z=_t.get(E);Z.__webglFramebuffer=F,Z.__useDefaultFramebuffer=F===void 0},this.setRenderTarget=function(E,F=0,Z=0){j=E,V=F,B=Z;let H=null,W=!1,vt=!1;if(E){let yt=_t.get(E);if(yt.__useDefaultFramebuffer!==void 0){it.bindFramebuffer(I.FRAMEBUFFER,yt.__webglFramebuffer),gt.copy(E.viewport),Tt.copy(E.scissor),Zt=E.scissorTest,it.viewport(gt),it.scissor(Tt),it.setScissorTest(Zt),X=-1;return}else if(yt.__webglFramebuffer===void 0)Rt.setupRenderTarget(E);else if(yt.__hasExternalTextures)Rt.rebindTextures(E,_t.get(E.texture).__webglTexture,_t.get(E.depthTexture).__webglTexture);else if(E.depthBuffer){let qt=E.depthTexture;if(yt.__boundDepthTexture!==qt){if(qt!==null&&_t.has(qt)&&(E.width!==qt.image.width||E.height!==qt.image.height))throw new Error("THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.");Rt.setupDepthRenderbuffer(E)}}let Ct=E.texture;(Ct.isData3DTexture||Ct.isDataArrayTexture||Ct.isCompressedArrayTexture)&&(vt=!0);let zt=_t.get(E).__webglFramebuffer;E.isWebGLCubeRenderTarget?(Array.isArray(zt[F])?H=zt[F][Z]:H=zt[F],W=!0):E.samples>0&&Rt.useMultisampledRTT(E)===!1?H=_t.get(E).__webglMultisampledFramebuffer:Array.isArray(zt)?H=zt[Z]:H=zt,gt.copy(E.viewport),Tt.copy(E.scissor),Zt=E.scissorTest}else gt.copy(bt).multiplyScalar(et).round(),Tt.copy(Gt).multiplyScalar(et).round(),Zt=It;if(Z!==0&&(H=L),it.bindFramebuffer(I.FRAMEBUFFER,H)&&it.drawBuffers(E,H),it.viewport(gt),it.scissor(Tt),it.setScissorTest(Zt),W){let yt=_t.get(E.texture);I.framebufferTexture2D(I.FRAMEBUFFER,I.COLOR_ATTACHMENT0,I.TEXTURE_CUBE_MAP_POSITIVE_X+F,yt.__webglTexture,Z)}else if(vt){let yt=F;for(let Ct=0;Ct<E.textures.length;Ct++){let zt=_t.get(E.textures[Ct]);I.framebufferTextureLayer(I.FRAMEBUFFER,I.COLOR_ATTACHMENT0+Ct,zt.__webglTexture,Z,yt)}}else if(E!==null&&Z!==0){let yt=_t.get(E.texture);I.framebufferTexture2D(I.FRAMEBUFFER,I.COLOR_ATTACHMENT0,I.TEXTURE_2D,yt.__webglTexture,Z)}X=-1};function $c(E){let F=_t.get(E);return(F.__readFormat!==E.format||F.__readType!==E.type)&&(F.__readFormat=E.format,F.__readType=E.type,F.__formatReadable=Mt.textureFormatReadable(E.format),F.__typeReadable=Mt.textureTypeReadable(E.type)),F}this.readRenderTargetPixels=function(E,F,Z,H,W,vt,Dt,yt=0){if(!(E&&E.isWebGLRenderTarget)){Wt("WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let Ct=_t.get(E).__webglFramebuffer;if(E.isWebGLCubeRenderTarget&&Dt!==void 0&&(Ct=Ct[Dt]),Array.isArray(Ct)&&(Ct=Ct[0]),Ct){let zt=it.getBoundFramebuffer(I.READ_FRAMEBUFFER);it.bindFramebuffer(I.READ_FRAMEBUFFER,Ct);try{let qt=E.textures[yt],ce=qt.format,Ft=qt.type;E.textures.length>1&&I.readBuffer(I.COLOR_ATTACHMENT0+yt);let se=$c(qt);if(se.__formatReadable===!1){Wt("WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(se.__typeReadable===!1){Wt("WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}F>=0&&F<=E.width-H&&Z>=0&&Z<=E.height-W&&I.readPixels(F,Z,H,W,dt.convert(ce),dt.convert(Ft),vt)}finally{it.bindFramebuffer(I.READ_FRAMEBUFFER,zt)}}},this.readRenderTargetPixelsAsync=async function(E,F,Z,H,W,vt,Dt,yt=0){if(!(E&&E.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let Ct=_t.get(E).__webglFramebuffer;if(E.isWebGLCubeRenderTarget&&Dt!==void 0&&(Ct=Ct[Dt]),Array.isArray(Ct)&&(Ct=Ct[0]),Ct)if(F>=0&&F<=E.width-H&&Z>=0&&Z<=E.height-W){let zt=it.getBoundFramebuffer(I.READ_FRAMEBUFFER);it.bindFramebuffer(I.READ_FRAMEBUFFER,Ct);let qt=E.textures[yt],ce=qt.format,Ft=qt.type;E.textures.length>1&&I.readBuffer(I.COLOR_ATTACHMENT0+yt);let se=$c(qt);if(se.__formatReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(se.__typeReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");let De=I.createBuffer();I.bindBuffer(I.PIXEL_PACK_BUFFER,De),I.bufferData(I.PIXEL_PACK_BUFFER,vt.byteLength,I.STREAM_READ),I.readPixels(F,Z,H,W,dt.convert(ce),dt.convert(Ft),0),I.bindBuffer(I.PIXEL_PACK_BUFFER,null),it.bindFramebuffer(I.READ_FRAMEBUFFER,zt);let Ce=I.fenceSync(I.SYNC_GPU_COMMANDS_COMPLETE,0);return I.flush(),await su(I,Ce,4),I.bindBuffer(I.PIXEL_PACK_BUFFER,De),I.getBufferSubData(I.PIXEL_PACK_BUFFER,0,vt),I.bindBuffer(I.PIXEL_PACK_BUFFER,null),I.deleteBuffer(De),I.deleteSync(Ce),vt}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(E,F=null,Z=0){let H=Math.pow(2,-Z),W=Math.floor(E.image.width*H),vt=Math.floor(E.image.height*H),Dt=F!==null?F.x:0,yt=F!==null?F.y:0;Rt.setTexture2D(E,0),it.activeTexture(I.TEXTURE0),I.copyTexSubImage2D(I.TEXTURE_2D,Z,0,0,Dt,yt,W,vt),it.unbindTexture()},this.copyTextureToTexture=function(E,F,Z=null,H=null,W=0,vt=0){let Dt,yt,Ct,zt,qt,ce,Ft,se,De,Ce=E.isCompressedTexture?E.mipmaps[vt]:E.image;if(Z!==null)Dt=Z.max.x-Z.min.x,yt=Z.max.y-Z.min.y,Ct=Z.isBox3?Z.max.z-Z.min.z:1,zt=Z.min.x,qt=Z.min.y,ce=Z.isBox3?Z.min.z:0;else{let pe=Math.pow(2,-W);Dt=Math.floor(E.width*pe),yt=Math.floor(E.height*pe),E.isDataArrayTexture?Ct=Ce.depth:E.isData3DTexture?Ct=Math.floor(Ce.depth*pe):Ct=1,zt=0,qt=0,ce=0}H!==null?(Ft=H.x,se=H.y,De=H.z):(Ft=0,se=0,De=0);let Ee=dt.convert(F.format),Ye=dt.convert(F.type),Ut;F.isData3DTexture?(Rt.setTexture3D(F,0),Ut=I.TEXTURE_3D):F.isDataArrayTexture||F.isCompressedArrayTexture?(Rt.setTexture2DArray(F,0),Ut=I.TEXTURE_2D_ARRAY):(Rt.setTexture2D(F,0),Ut=I.TEXTURE_2D),it.activeTexture(I.TEXTURE0),it.pixelStorei(I.UNPACK_FLIP_Y_WEBGL,F.flipY),it.pixelStorei(I.UNPACK_PREMULTIPLY_ALPHA_WEBGL,F.premultiplyAlpha),it.pixelStorei(I.UNPACK_ALIGNMENT,F.unpackAlignment);let ei=it.getParameter(I.UNPACK_ROW_LENGTH),_e=it.getParameter(I.UNPACK_IMAGE_HEIGHT),Pn=it.getParameter(I.UNPACK_SKIP_PIXELS),Ze=it.getParameter(I.UNPACK_SKIP_ROWS),Tr=it.getParameter(I.UNPACK_SKIP_IMAGES);it.pixelStorei(I.UNPACK_ROW_LENGTH,Ce.width),it.pixelStorei(I.UNPACK_IMAGE_HEIGHT,Ce.height),it.pixelStorei(I.UNPACK_SKIP_PIXELS,zt),it.pixelStorei(I.UNPACK_SKIP_ROWS,qt),it.pixelStorei(I.UNPACK_SKIP_IMAGES,ce);let mn=E.isDataArrayTexture||E.isData3DTexture,Ln=F.isDataArrayTexture||F.isData3DTexture;if(E.isDepthTexture){let pe=_t.get(E),qe=_t.get(F),Ei=_t.get(pe.__renderTarget),Ie=_t.get(qe.__renderTarget);it.bindFramebuffer(I.READ_FRAMEBUFFER,Ei.__webglFramebuffer),it.bindFramebuffer(I.DRAW_FRAMEBUFFER,Ie.__webglFramebuffer);for(let Ge=0;Ge<Ct;Ge++)mn&&(I.framebufferTextureLayer(I.READ_FRAMEBUFFER,I.COLOR_ATTACHMENT0,_t.get(E).__webglTexture,W,ce+Ge),I.framebufferTextureLayer(I.DRAW_FRAMEBUFFER,I.COLOR_ATTACHMENT0,_t.get(F).__webglTexture,vt,De+Ge)),I.blitFramebuffer(zt,qt,zt+Dt,qt+yt,Ft,se,Ft+Dt,se+yt,I.DEPTH_BUFFER_BIT,I.NEAREST);it.bindFramebuffer(I.READ_FRAMEBUFFER,null),it.bindFramebuffer(I.DRAW_FRAMEBUFFER,null)}else if(W!==0||E.isRenderTargetTexture||_t.has(E)){let pe=_t.get(E),qe=_t.get(F);it.bindFramebuffer(I.READ_FRAMEBUFFER,U),it.bindFramebuffer(I.DRAW_FRAMEBUFFER,O);for(let Ei=0;Ei<Ct;Ei++)mn?I.framebufferTextureLayer(I.READ_FRAMEBUFFER,I.COLOR_ATTACHMENT0,pe.__webglTexture,W,ce+Ei):I.framebufferTexture2D(I.READ_FRAMEBUFFER,I.COLOR_ATTACHMENT0,I.TEXTURE_2D,pe.__webglTexture,W),Ln?I.framebufferTextureLayer(I.DRAW_FRAMEBUFFER,I.COLOR_ATTACHMENT0,qe.__webglTexture,vt,De+Ei):I.framebufferTexture2D(I.DRAW_FRAMEBUFFER,I.COLOR_ATTACHMENT0,I.TEXTURE_2D,qe.__webglTexture,vt),W!==0?I.blitFramebuffer(zt,qt,zt+Dt,qt+yt,Ft,se,Ft+Dt,se+yt,I.COLOR_BUFFER_BIT,I.NEAREST):Ln?I.copyTexSubImage3D(Ut,vt,Ft,se,De+Ei,zt,qt,Dt,yt):I.copyTexSubImage2D(Ut,vt,Ft,se,zt,qt,Dt,yt);it.bindFramebuffer(I.READ_FRAMEBUFFER,null),it.bindFramebuffer(I.DRAW_FRAMEBUFFER,null)}else Ln?E.isDataTexture||E.isData3DTexture?I.texSubImage3D(Ut,vt,Ft,se,De,Dt,yt,Ct,Ee,Ye,Ce.data):F.isCompressedArrayTexture?I.compressedTexSubImage3D(Ut,vt,Ft,se,De,Ce.width,Ce.height,Ct,Ee,Ce.data):I.texSubImage3D(Ut,vt,Ft,se,De,Dt,yt,Ct,Ee,Ye,Ce):E.isDataTexture?I.texSubImage2D(I.TEXTURE_2D,vt,Ft,se,Dt,yt,Ee,Ye,Ce.data):E.isCompressedTexture?I.compressedTexSubImage2D(I.TEXTURE_2D,vt,Ft,se,Ce.width,Ce.height,Ee,Ce.data):I.texSubImage2D(I.TEXTURE_2D,vt,Ft,se,Dt,yt,Ee,Ye,Ce);it.pixelStorei(I.UNPACK_ROW_LENGTH,ei),it.pixelStorei(I.UNPACK_IMAGE_HEIGHT,_e),it.pixelStorei(I.UNPACK_SKIP_PIXELS,Pn),it.pixelStorei(I.UNPACK_SKIP_ROWS,Ze),it.pixelStorei(I.UNPACK_SKIP_IMAGES,Tr),vt===0&&F.generateMipmaps===!0&&F.mipmapsAutoUpdate===!0&&I.generateMipmap(Ut),it.unbindTexture()},this.initRenderTarget=function(E){_t.get(E).__webglFramebuffer===void 0&&Rt.setupRenderTarget(E)},this.initTexture=function(E){E.isCubeTexture?Rt.setTextureCube(E,0):E.isData3DTexture?Rt.setTexture3D(E,0):E.isDataArrayTexture||E.isCompressedArrayTexture?Rt.setTexture2DArray(E,0):Rt.setTexture2D(E,0),it.unbindTexture()},this.resetState=function(){V=0,B=0,j=null,it.reset(),St.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return vi}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(t){this._outputColorSpace=t;let e=this.getContext();e.drawingBufferColorSpace=re._getDrawingBufferColorSpace(t),e.unpackColorSpace=re._getUnpackColorSpace()}};var Kn=(s=0,t=0,e=0)=>({value:new z(s,t,e)}),Mc=(s=0,t=0,e=0,i=0)=>({value:new Me(s,t,e,i)}),fn=s=>({value:s}),Jt={uTime:fn(0),uCam:Kn(),uBulb:Kn(0,1,0),uSun:Kn(1,1,1),uSky:Kn(.4,.5,.6),uGnd:Kn(.3,.25,.2),uFog:Mc(0,0,0,0),uFogMax:fn(0),uGlow:Kn(),uVex:fn(1),uZoom:fn(1),uShadow:{value:null},uShadowM:{value:new ve},uShadowInfo:Mc(1,1,1,0),uTex:{value:null},uBrush:Mc(0,0,1,0),uBrushCol:Kn(1,1,1),uDetail:fn(1),uFocal:fn(400),uWind:fn(1),uGrass:fn(40),uFlash:fn(0)},Wu=`
precision highp float; precision highp int; precision highp sampler2D;
uniform float uTime,uVex,uZoom,uFogMax,uDetail,uFocal,uWind,uGrass; uniform vec3 uCam,uBulb,uSun,uSky,uGnd,uGlow,uBrushCol; uniform vec4 uFog,uShadowInfo,uBrush; uniform mat4 uShadowM; uniform sampler2D uShadow,uTex;
`,wx=`
float bayer(){ ivec2 p=ivec2(gl_FragCoord.xy)&3; int i=p.x+p.y*4; const float m[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (m[i]+.5)/16.; }
float shadowAt(vec3 wp, vec3 n, float b){
  if(uShadowInfo.w<.5) return 1.;
  vec3 q=wp+n*uShadowInfo.x; vec4 s=uShadowM*vec4(q,1.); vec3 c=s.xyz*.5+.5; if(c.x<.002||c.y<.002||c.x>.998||c.y>.998||c.z>1.) return 1.;
  vec2 o=(vec2(b,fract(b*4.+.25))-.5)*uShadowInfo.y*1.7; float d=texture(uShadow,c.xy+o).r; float e=max(abs(c.x-.5),abs(c.y-.5))*2.; return max(step(c.z-uShadowInfo.z,d),step(1.-b*.2,e));
}
vec3 lit(vec3 alb, vec3 n, vec3 wp, float sky){
  float b=bayer(); vec3 L=normalize(uBulb-wp); float q=clamp(dot(n,L)*1.12,0.,1.); if(q>0.) q*=shadowAt(wp,n,b)*smoothstep(.15,.7,sky);
  q=clamp(floor(q*5.+b)/5.,0.,1.); return alb*(mix(uGnd,uSky,n.y*.5+.5)*(.12+.88*sky)+uSun*q);
}
vec3 haze(vec3 c, vec3 wp){ vec3 v=wp-uCam; float d=length(v); float k=d*uFog.w; float a=(1.-exp(-k*sqrt(k)))*uFogMax; vec3 fc=uFog.rgb+uGlow*pow(max(dot(v/d,normalize(uBulb-uCam)),0.),6.); return mix(c,fc,a); }
vec4 done(vec3 c){ c=c*1.2*(1.+c*.1)/(1.+c*.72); return vec4(sqrt(clamp(c,0.,1.)),1.); }
vec4 texel(vec3 p, vec3 n, float dist, float b){ float l=log2(max(dist*16./uFocal,1.)); l=floor(l+smoothstep(.75,1.,fract(l))*step(b,fract(l)*4.-3.)); float s=exp2(l)*8.; vec3 a=abs(n); vec2 uv=a.y>max(a.x,a.z)*.8?p.xz:a.x>a.z?p.zy:p.xy; return textureLod(uTex,uv/s,0.); }
`,Fi=s=>new Mi({glslVersion:mr,uniforms:{...Jt,...s.u||{}},vertexShader:Wu+s.v,fragmentShader:Wu+`out vec4 o_;
`+wx+s.f,side:s.side===void 0?Ni:s.side,depthWrite:s.depthWrite!==!1,depthTest:s.depthTest!==!1,transparent:!!s.blend,blending:s.blend||cn,toneMapped:!1,name:s.name||""}),Ax="in vec4 aN,aC,aM; out vec3 vW,vN,vC,vM; out float vS; void main(){ vec4 w=modelMatrix*vec4(position,1.); w.y*=uVex; vW=w.xyz; vN=vec3(aN.x*uVex,aN.y,aN.z*uVex); vC=aC.rgb; vM=aM.rgb; vS=aM.a; gl_Position=projectionMatrix*viewMatrix*w; }",qu=s=>Fi({name:"ground",u:{uFade:s},v:Ax,f:`in vec3 vW,vN,vC,vM; in float vS; uniform float uFade; void main(){
  float b=bayer(); if(uFade<b) discard; vec3 n=normalize(vN); float d=length(vW-uCam); vec4 t=texel(vW,n,d,b); float w=dot(t.rgb,vM)+.5*(1.-clamp(vM.r+vM.g+vM.b,0.,1.));
  float k=(w-.5)*uDetail; vec3 alb=vC*vC; alb*=1.+k*vec3(1.05,.85,.55); vec3 c=lit(alb,n,vW,vS);
  if(uBrush.w>.5){ float r=length(vW.xz-uBrush.xy)/uBrush.z; float px=d/uFocal/uBrush.z; float ring=smoothstep(px*2.2,px*1.,abs(r-1.)); float fill=step(r,1.)*.13*step(b,.5); c=mix(c,uBrushCol,max(ring,fill)); }
  o_=done(haze(c,vW)); }`}),Xu=()=>Fi({name:"groundDepth",v:"void main(){ vec4 w=modelMatrix*vec4(position,1.); w.y*=uVex; gl_Position=projectionMatrix*viewMatrix*w; }",f:"void main(){ o_=vec4(1.); }",side:je}),Yu=s=>Fi({name:"water",u:{uFade:s},v:"in vec4 aP; out vec3 vW; out float vD; void main(){ vec4 w=modelMatrix*vec4(aP.xyz,1.); vD=aP.w; w.y*=uVex; vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }",f:`in vec3 vW; in float vD; uniform float uFade; void main(){
  float b=bayer(); if(uFade<b) discard; float dist=length(vW-uCam); float px=dist/uFocal; float ds=max(1.,px*3.);
  float a=smoothstep(0.,.9*ds,vD)*.36+.62+smoothstep(1.,5.,vD/ds)*.3; vec3 V=(uCam-vW)/dist; a=max(max(a,1.-V.y),smoothstep(1.2,3.5,px)*step(0.,vD)); if(vD<-.6*ds||a<b*.96+.02) discard;
  float s=exp2(floor(log2(max(dist*24./uFocal,1.)))); vec2 q=vW.xz/s; float t=uTime; vec2 g=floor(q*3.)/3.;
  float w1=texture(uTex,(g+vec2(t*.35,t*.21))/19.).r, w2=texture(uTex,(g.yx-vec2(t*.27,-t*.18))/23.).b; float w=w1*.6+w2*.4;
  vec3 deep=vec3(.016,.105,.30), shal=vec3(.045,.42,.60); float m=clamp(vD/(9.+px*5.),0.,1.); m=floor(m*4.+b)/4.; vec3 alb=mix(shal,deep,m); alb*=.86+.4*step(.55,w)*uDetail;
  vec3 n=normalize(vec3((w1-.5)*.5*uDetail,1.,(w2-.5)*.5*uDetail)); vec3 c=lit(alb*1.15,n,vW,1.);
  float fr=pow(1.-max(V.y,0.),4.); c=mix(c,uFog.rgb+uSky*.25,fr*.55*step(.001,uFogMax)); vec3 R=reflect(-V,n); float sp=pow(max(dot(R,normalize(uBulb-vW)),0.),90.); c+=uSun*step(.35+.4*b,sp*(.6+w))*.4;
  float foam=step(vD,(.22+.2*sin(t*1.3+w*7.))*min(ds,3.))*step(.42,w); c=mix(c,(uSky+uSun)*.7,foam*.8*uDetail*(1.-smoothstep(1.,2.5,px)));
  if(uBrush.w>.5){ float r=length(vW.xz-uBrush.xy)/uBrush.z, p2=px/uBrush.z; c=mix(c,uBrushCol,max(smoothstep(p2*2.2,p2,abs(r-1.)),step(r,1.)*.13*step(b,.5))); }
  o_=done(haze(c,vW)); }`}),Zu=s=>`in vec4 aN,aC,a0,a1; ${s?"":"out vec3 vW,vN,vC,vL; out float vLeaf,vNear;"} void main(){
  float need=log2(max(uZoom,1.))-1., vis=smoothstep(-.35,.35,a1.y+a1.w*.5-.25-need+(uZoom<1.02?9.:0.)); vec3 base=vec3(a0.x,a0.y*uVex,a0.z); float dist=length(base-uCam);
#ifdef GRASS
  vis=1.-smoothstep(uGrass*.65,uGrass,dist+a1.w*uGrass*.2); vis*=step(uZoom,1.6);
#endif
  float s=a0.w*uZoom*vis; float c=cos(a1.x),k=sin(a1.x); vec3 p=position; float leaf=aC.a; float sw=uWind*sin(uTime*1.7+a1.w*20.+base.x*.05)*.035*p.y*step(.3,leaf); vec3 q=vec3(p.x*c-p.z*k+sw,p.y,p.x*k+p.z*c)*s;
  ${s?"":"float C=a1.z; vec3 tint=vec3(floor(C/65536.),mod(floor(C/256.),256.),mod(C,256.))/255.; vC=mix(aC.rgb,tint*aC.rgb*1.25,step(.3,leaf)); vN=vec3(aN.x*c-aN.z*k,aN.y,aN.x*k+aN.z*c); vW=base+q; vL=p*a0.w; vLeaf=leaf; vNear=dist;"}
  gl_Position=vis<.02?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(base+q,1.); }`,vr=s=>{let t=Fi({name:"prop",side:s?je:Ni,v:Zu(!1),f:`in vec3 vW,vN,vC,vL; in float vLeaf,vNear; void main(){
  vec3 n=normalize(vN);
#ifdef GRASS
  n=normalize(vec3(n.x*.25,1.,n.z*.25)); vec4 t=vec4(.5);
#else
  vec4 t=texel(vL,n,vNear/max(uZoom,1.),bayer());
#endif
  float w=vLeaf>.6?t.a:t.g; vec3 alb=vC*vC*(1.+(w-.5)*(vLeaf>.6?1.5:.7)*uDetail); vec3 c=lit(alb,n,vW,1.); if(vLeaf>.6) c+=alb*uSun*.1; o_=done(haze(c,vW)); }`});return s&&(t.defines={GRASS:1}),t},Ku=()=>Fi({name:"propDepth",v:Zu(!0),f:"void main(){ o_=vec4(1.); }",side:je}),Ju=s=>Fi({name:"sky",depthTest:!1,depthWrite:!1,u:s,v:"out vec3 vD; uniform mat4 uInv; void main(){ vec4 a=uInv*vec4(position.xy,1.,1.); vD=a.xyz/a.w-uCam; gl_Position=vec4(position.xy,1.,1.); }",f:`in vec3 vD; uniform vec3 uZen,uHor; uniform float uInside,uNight; 
  float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  void main(){ vec3 d=normalize(vD); float up=clamp(d.y,0.,1.); vec3 L=normalize(uBulb-uCam); float g=max(dot(d,L),0.);
  vec3 inn=mix(uHor,uZen,pow(up,.55)); inn+=uGlow*(pow(g,6.)*.9+pow(g,60.)*1.2);
  if(uNight>.01){ vec3 q=d*70.; vec3 id=floor(q); float s=h3(id); vec3 o=fract(q)-.5; float tw=.6+.4*sin(uTime*2.+s*90.); inn+=vec3(.9,.86,.7)*step(.985,s)*step(length(o),.22)*uNight*tw*smoothstep(.02,.25,up); }
  vec3 outn=vec3(.0012,.0035,.0075)+uGlow*vec3(.55,.5,.4)*(pow(g,5.)*.10+pow(g,24.)*.16); o_=done(mix(outn,inn,uInside)); }`}),An=s=>Fi({name:"room",u:s,side:je,v:"in vec4 aN,aC; out vec3 vW,vN,vL; out vec4 vC; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*aN.xyz); vC=aC; vL=position; gl_Position=projectionMatrix*viewMatrix*w; }",f:`in vec3 vW,vN,vL; in vec4 vC; uniform vec4 uLamp[3]; uniform vec3 uLampCol[3]; uniform vec3 uMoon; uniform float uUnit,uRoomFog; void main(){
  vec3 n=normalize(vN); vec3 V=uCam-vW; if(dot(n,V)<0.) n=-n; float b=bayer(); vec3 L=vec3(0.); for(int i=0;i<3;i++){ vec3 d=uLamp[i].xyz-vW; float l=length(d)/uUnit; float q=max(dot(n,d/(l*uUnit)),0.)*.9+.1; q=floor(q*11.+b)/11.; L+=uLampCol[i]*q/(.95+l*l*.5); } L+=uMoon*(max(dot(n,normalize(vec3(-.6,.55,.35))),0.)+.35);
  float s=vL.y*0.+1.; vec3 a=abs(n); vec2 uv=a.y>max(a.x,a.z)*.8?vL.xz:a.x>a.z?vL.zy:vL.xy; float t=vC.a>.5?textureLod(uTex,uv*vec2(.9,3.4),0.).b:textureLod(uTex,uv*vec2(.6,3.),0.).g; vec3 alb=vC.rgb*vC.rgb*(1.+(t-.5)*(vC.a>.5?.13:.35)*s);
  vec3 c=alb*L; if(uRoomFog>0.){ vec3 h=haze(c,vW); c=mix(c,h,uRoomFog); } o_=done(c); }`}),$u=s=>Fi({name:"glow",u:s,blend:Ts,depthWrite:!1,v:"out vec2 vP; uniform float uSize; void main(){ vP=position.xy; vec4 c=viewMatrix*modelMatrix*vec4(0.,0.,0.,1.); c.xy+=position.xy*uSize; gl_Position=projectionMatrix*c; }",f:"in vec2 vP; uniform vec3 uCol; void main(){ float r=length(vP); if(r>1.) discard; float a=pow(1.-r,3.)*.75; a=floor(a*24.+bayer())/24.; o_=vec4(uCol*a,1.); }"}),ju=s=>Fi({name:"cone",u:s,blend:Ts,depthWrite:!1,side:je,v:"out float vH; out vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vH=position.y; vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }",f:"in float vH; in vec3 vW; uniform vec3 uCol; void main(){ float a=.13*smoothstep(.05,.8,vH); a=floor(a*40.+bayer())/40.; o_=vec4(uCol*a,1.); }"}),Qu=s=>Fi({name:"bulb",u:s,v:"in vec4 aN; out vec3 vN,vV; out float vY; void main(){ vec4 w=modelMatrix*vec4(position,1.); vN=normalize(mat3(modelMatrix)*aN.xyz); vV=uCam-w.xyz; vY=position.y; gl_Position=projectionMatrix*viewMatrix*w; }",f:"in vec3 vN,vV; in float vY; uniform vec3 uCol; uniform float uOn; void main(){ vec3 n=normalize(vN),v=normalize(vV); float c=max(dot(n,v),0.); vec3 glass=mix(vec3(.16,.17,.19),vec3(.05,.055,.065),c); vec3 hot=mix(uCol*.75,vec3(1.35,1.2,.86)*max(uCol.r,.2),smoothstep(.2,.9,c)); float hl=step(.93,dot(n,normalize(v+vec3(.55,.5,0.)))); vec3 k=mix(glass,hot,uOn)+hl*vec3(.5); o_=done(k); }"}),tf=s=>Fi({name:"post",u:s,depthTest:!1,depthWrite:!1,v:"out vec2 vP; void main(){ vP=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }",f:`in vec2 vP; uniform sampler2D uSrc; uniform vec2 uSize; uniform float uVig,uFadeOut; void main(){ ivec2 p=ivec2(vP*uSize); vec3 c=texelFetch(uSrc,p,0).rgb; ivec2 q=p&3; const float m[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); float b=(m[q.x+q.y*4]+.5)/16.-.5;
  vec2 e=vP-.5; c*=1.-dot(e,e)*uVig; float g=dot(c,vec3(.3,.59,.11)); c=mix(vec3(g),c,1.12); c=floor(c*26.+.5+b*.9)/26.; o_=vec4(c*uFadeOut,1.); }`});function ci(s,t,e=0,i=0){let n=(s|0)^2654435769;return n=Math.imul(n^(t|0),2246822507),n^=n>>>13,n=Math.imul(n^(e|0),3266489909),n^=n>>>16,n=Math.imul(n^(i|0),668265263),n^=n>>>15,n=Math.imul(n,374761393),n^=n>>>14,n>>>0}var fe=(s,t,e)=>ci(s,t,e)/4294967296,sf=(s,t,e,i)=>ci(s,t,e,i)/4294967296;function rf(s){let t=String(s),e=2166136261;for(let i=0;i<t.length;i++)e^=t.charCodeAt(i),e=Math.imul(e,16777619);return ci(e,t.length,77)}var To=class{constructor(t){this.a=ci(t,1),this.b=ci(t,2),this.c=ci(t,3),this.d=1;for(let e=0;e<8;e++)this.next()}next(){let t=(this.a+this.b|0)+this.d|0;return this.d=this.d+1|0,this.a=this.b^this.b>>>9,this.b=this.c+(this.c<<3)|0,this.c=this.c<<21|this.c>>>11,this.c=this.c+t|0,(t>>>0)/4294967296}range(t,e){return t+(e-t)*this.next()}int(t){return Math.floor(this.next()*t)}pick(t){return t[this.int(t.length)]}},ef=["Amber","Quiet","Lost","Humming","Paper","Golden","Hollow","Little","Drowsy","Stray","Copper","Mossy","Second","Folded","Dusty","Bright"],nf=["Attic","Meadow","Harbor","Orchard","Lantern","Parcel","Valley","Garden","Island","Cellar","Marsh","Summit","Corner","Tide","Thicket","Morning"],Sc=(s=Math.random)=>`${ef[Math.floor(s()*ef.length)]} ${nf[Math.floor(s()*nf.length)]}`;function af(){let t=new Uint8Array(16384),e=o=>(o%64+64)%64,i=(o,l,c,h)=>{let u=l/h,f=c/h,m=Math.floor(u),g=Math.floor(f),x=64/h,d=(v,S)=>fe(o,(v%x+x)%x,(S%x+x)%x),p=u-m,y=f-g;return(d(m,g)*(1-p)+d(m+1,g)*p)*(1-y)+(d(m,g+1)*(1-p)+d(m+1,g+1)*p)*y},n=(o,l)=>Math.round(o*l)/l,r=[];for(let o=0;o<26;o++)r.push([fe(9,o,0)*64,fe(9,o,1)*64,fe(9,o,2)]);for(let o=0;o<64;o++)for(let l=0;l<64;l++){let c=(o*64+l)*4,h=.45*i(1,l,o,8)+.3*fe(2,l>>1,o>>1)+.25*fe(3,l,o),u=1e9,f=1e9,m=0;for(let p of r){let y=Math.abs(e(l-p[0]+32)-32),v=Math.abs(e(o-p[1]+64/2)-64/2),S=Math.max(y,v)+.35*Math.min(y,v);S<u?(f=u,u=S,m=p[2]):S<f&&(f=S)}let g=f-u<1.1?.12:.36+m*.36+(fe(4,l,o)-.5)*.14,x=.5+.14*Math.sin(o/64*6.2832*5+2.2*Math.sin(l/64*6.2832))+(fe(5,l,o)-.5)*.24,d=.55*i(6,l,o,8)+.45*fe(7,l>>1,o>>1);t[c]=255*n(h,6),t[c+1]=255*n(g,8),t[c+2]=255*n(x,8),t[c+3]=255*n(d,5)}let a=new Ss(t,64,64,gi);return a.wrapS=a.wrapT=gs,a.magFilter=a.minFilter=ye,a.needsUpdate=!0,a}re.enabled=!1;var of=()=>{let s=new Le;return s.setAttribute("position",new ue(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3)),s},Ro=class{constructor(t){this.canvas=t;let e=this.r=new wo({canvas:t,antialias:!1,alpha:!1,depth:!1,stencil:!1,powerPreference:"high-performance"});e.autoClear=!1,e.outputColorSpace=Bn,e.info.autoReset=!1,e.setPixelRatio(1),this.cam=new ni(42,1,.1,1e3),this.flat=new zn(-1,1,1,-1,0,1),this.rt=new $e(4,4,{minFilter:ye,magFilter:ye,depthBuffer:!0,generateMipmaps:!1}),this.skyU={uInv:{value:new ve},uZen:{value:new z},uHor:{value:new z},uInside:{value:0},uNight:{value:0}},this.sky=new be(of(),Ju(this.skyU)),this.sky.frustumCulled=!1,this.postU={uSrc:{value:this.rt.texture},uSize:{value:new le(4,4)},uVig:{value:.55},uFadeOut:{value:1}},this.post=new be(of(),tf(this.postU)),this.post.frustumCulled=!1,Jt.uTex.value=af(),this.lines=450,this.scaleDown=1,this.shadowCam=new zn(-1,1,1,-1,.1,10),this.setShadow(1024),this.shadowAge=99,this.lastFocus=new z(1e9,0,0),this.lastExtent=0,this.resize()}setShadow(t){if(this.sm&&(this.sm.depthTexture.dispose(),this.sm.dispose(),this.sm=null),this.shadowSize=t,Jt.uShadowInfo.value.w=t?1:0,!t)return;let e=new Li(t,t,mi);e.minFilter=e.magFilter=ye,e.compareFunction=null,this.sm=new $e(t,t,{depthTexture:e,minFilter:ye,magFilter:ye}),Jt.uShadow.value=e,this.shadowAge=99}resize(){let t=window.devicePixelRatio||1,e=Math.max(1,Math.round(window.innerWidth*t)),i=Math.max(1,Math.round(window.innerHeight*t)),n=Math.min(e,i),r=Math.max(1,Math.round(n/this.lines*this.scaleDown)),a=Math.max(2,Math.ceil(e/r)),o=Math.max(2,Math.ceil(i/r));this.px=r,!(a===this.w&&o===this.h&&this.cssW===e)&&(this.w=a,this.h=o,this.cssW=e,this.rt.setSize(a,o),this.r.setSize(a,o,!1),this.canvas.style.width=`${a*r/t}px`,this.canvas.style.height=`${o*r/t}px`,this.postU.uSize.value.set(a,o),this.cam.aspect=a/o,this.cam.fov=a<o?54:42,this.cam.updateProjectionMatrix(),this.focal=o/(2*Math.tan(this.cam.fov*Math.PI/360)),Jt.uFocal.value=this.focal)}shadows(t,e,i,n,r,a){if(!this.sm)return;let o=new z().copy(Jt.uBulb.value).sub(t).normalize();o.y<.2&&(o.y=.2,o.normalize()),this.shadowAge++;let l=this.lastFocus.distanceTo(t)>e*.04||Math.abs(e/(this.lastExtent||1)-1)>.08;if(this.shadowAge<a&&!l&&!this.shadowDirty)return;this.shadowAge=0,this.shadowDirty=!1,this.lastFocus.copy(t),this.lastExtent=e;let c=this.shadowCam,h=e*1.5+(n-i)+50;c.left=c.bottom=-e,c.right=c.top=e,c.near=0,c.far=h*2,c.updateProjectionMatrix(),c.position.copy(t).addScaledVector(o,h),c.up.set(0,0,1),Math.abs(o.z)>.95&&c.up.set(0,1,0),c.lookAt(t),c.updateMatrixWorld();let u=2*e/this.shadowSize,f=c.matrixWorldInverse,m=new z(0,0,0).applyMatrix4(f),g=m.x-Math.round(m.x/u)*u,x=m.y-Math.round(m.y/u)*u;c.position.add(new z(g,x,0).applyQuaternion(c.quaternion)),c.updateMatrixWorld(),Jt.uShadowM.value.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse),Jt.uShadowInfo.value.set(u*1.6,1/this.shadowSize,u*1.5/(h*2),1),this.r.setRenderTarget(this.sm),this.r.clear(!0,!0,!1),r(c)}frame(t){let e=this.r;this.cam.updateMatrixWorld(),Jt.uCam.value.setFromMatrixPosition(this.cam.matrixWorld),this.skyU.uInv.value.multiplyMatrices(this.cam.matrixWorld,this.cam.projectionMatrixInverse),e.setRenderTarget(this.rt),e.clear(!1,!0,!1),e.render(this.sky,this.flat),t(this.cam),e.setRenderTarget(null),e.render(this.post,this.flat)}};var En=[1,0,.9238795,.3826834,.7071068,.7071068,.3826834,.9238795,0,1,-.3826834,.9238795,-.7071068,.7071068,-.9238795,.3826834,-1,0,-.9238795,-.3826834,-.7071068,-.7071068,-.3826834,-.9238795,0,-1,.3826834,-.9238795,.7071068,-.7071068,.9238795,-.3826834],bi=[1,1,0,-1,1,0,1,-1,0,-1,-1,0,1,0,1,-1,0,1,1,0,-1,-1,0,-1,0,1,1,0,-1,1,0,1,-1,0,-1,-1,1,1,0,0,-1,1,-1,1,0,0,-1,-1];function dn(s,t,e){let i=Math.imul(t,521288629)^Math.imul(e,1597334677)^s;return i=Math.imul(i^i>>>15,739982445),i=Math.imul(i^i>>>12,695872825),(i^i>>>15)>>>0}function Be(s,t,e){let i=Math.floor(t),n=Math.floor(e),r=t-i,a=e-n,o=r*r*r*(r*(r*6-15)+10),l=a*a*a*(a*(a*6-15)+10),c=(dn(s,i,n)&15)<<1,h=En[c]*r+En[c+1]*a;c=(dn(s,i+1,n)&15)<<1;let u=En[c]*(r-1)+En[c+1]*a;c=(dn(s,i,n+1)&15)<<1;let f=En[c]*r+En[c+1]*(a-1);c=(dn(s,i+1,n+1)&15)<<1;let m=En[c]*(r-1)+En[c+1]*(a-1);return(h+(u-h)*o+(f+(m-f)*o-h-(u-h)*o)*l)*1.45}function Co(s,t,e,i){let n=Math.floor(t),r=Math.floor(e),a=Math.floor(i),o=t-n,l=e-r,c=i-a,h=o*o*(3-2*o),u=l*l*(3-2*l),f=c*c*(3-2*c),m=0,g=0;for(let x=0;x<2;x++){let d=dn(s,a+x,14201),p=c-x,y=(dn(d,n,r)&15)*3,v=bi[y]*o+bi[y+1]*l+bi[y+2]*p;y=(dn(d,n+1,r)&15)*3;let S=bi[y]*(o-1)+bi[y+1]*l+bi[y+2]*p;y=(dn(d,n,r+1)&15)*3;let A=bi[y]*o+bi[y+1]*(l-1)+bi[y+2]*p;y=(dn(d,n+1,r+1)&15)*3;let b=bi[y]*(o-1)+bi[y+1]*(l-1)+bi[y+2]*p,_=v+(S-v)*h,M=A+(b-A)*h,R=_+(M-_)*u;x?g=R:m=R}return m+(g-m)*f}function Oi(s,t,e,i,n=.5){let r=1,a=0,o=0;for(let l=0;l<i;l++)a+=r*Be(s+Math.imul(l,7919)|0,t,e),o+=r,r*=n,t=t*2+17.3,e=e*2-9.7;return a/o}function lf(s,t,e,i){let n=1,r=0,a=0,o=1;for(let l=0;l<i;l++){let c=1-Math.abs(Be(s+Math.imul(l,6151)|0,t,e))*1.5;c<0&&(c=0),c*=c,r+=n*c*o,a+=n,o=c,n*=.5,t=t*2+5.1,e=e*2+11.9}return r/a}var Pt=(s,t,e)=>s<t?t:s>e?e:s,Ue=(s,t,e)=>s+(t-s)*e,Ht=(s,t,e)=>{let i=Pt((e-s)/(t-s),0,1);return i*i*(3-2*i)};var Tn=(s,t,e)=>s.map((i,n)=>Ue(i,t[n],e));function cf(s,t=1){let e=(s%24+24)%24,i;if(e>=5&&e<=19.4)i=(e-12.2)/7.2;else{let c=(e>19?e-19.4:e+4.6)/9.6;i=1-2*Ht(.1,.9,c)}let n=i*1.02,r=Ht(4.6,7.6,e)*(1-Ht(16.9,19.7,e)),a=Ht(4.2,5.4,e)*(1-Ht(18.8,20.6,e)),o=Tn(Tn([1,.3,.07],[1,.66,.34],Ht(0,.5,r)),[1,.93,.78],Ht(.4,1,r)),l=r*1.6*t;return{ang:n,on:r,ember:a,dir:[Math.sin(n),Math.cos(n)],sun:o.map(c=>c*l),glow:o.map(c=>c*(.12*a+.5*r)*Math.min(1.6,t)),glass:o.map(c=>c*(.3*a+r*1.1)*Pt(t,.3,1.5)),night:1-r,sky:Tn([.045,.07,.15],[.25,.32,.43],r),gnd:Tn([.02,.028,.05],[.2,.15,.12],r),zen:Tn(Tn([.006,.012,.04],[.15,.11,.25],a),[.08,.24,.58],Ht(.45,1,r)),hor:Tn(Tn([.018,.03,.07],[.68,.27,.1],a),[.44,.6,.74],Ht(.5,1,r))}}var bc=s=>{let t=(s%24+24)%24,e=Math.floor(t),i=Math.floor((t-e)*60);return`${String(e).padStart(2,"0")}:${String(i).padStart(2,"0")}`};var xi=class{constructor(){this.p=[],this.n=[],this.c=[]}tri(t,e,i,n,r=0){let a=e[0]-t[0],o=e[1]-t[1],l=e[2]-t[2],c=i[0]-t[0],h=i[1]-t[1],u=i[2]-t[2],f=o*u-l*h,m=l*c-a*u,g=a*h-o*c,x=Math.hypot(f,m,g)||1;f/=x,m/=x,g/=x;for(let d of[t,e,i])this.p.push(d[0],d[1],d[2]),this.n.push(f*127,m*127,g*127,0),this.c.push(n[0],n[1],n[2],r*255)}quad(t,e,i,n,r,a){this.tri(t,e,i,r,a),this.tri(t,i,n,r,a)}tube(t,e,i,n,r,a,o=0,l=!1){let c=[e[0]-t[0],e[1]-t[1],e[2]-t[2]],h=Math.hypot(...c)||1,u=c.map(p=>p/h),f=Math.abs(u[1])>.9?[1,0,0]:[0,1,0],m=[f[1]*u[2]-f[2]*u[1],f[2]*u[0]-f[0]*u[2],f[0]*u[1]-f[1]*u[0]],g=Math.hypot(...m);m=m.map(p=>p/g);let x=[u[1]*m[2]-u[2]*m[1],u[2]*m[0]-u[0]*m[2],u[0]*m[1]-u[1]*m[0]],d=(p,y,v)=>{let S=v/r*Math.PI*2,A=Math.cos(S)*y,b=Math.sin(S)*y;return[p[0]+m[0]*A+x[0]*b,p[1]+m[1]*A+x[1]*b,p[2]+m[2]*A+x[2]*b]};for(let p=0;p<r;p++){let y=d(t,i,p),v=d(t,i,p+1),S=d(e,n,p+1),A=d(e,n,p);n<.001?this.tri(y,v,e,a,o):this.quad(y,v,S,A,a,o),l&&this.tri(A,S,e,a,o)}return this}blob(t,e,i,n=1,r=0,a=.85,o=.12,l=1){let h=[[-1,1.618,0],[1,1.618,0],[-1,-1.618,0],[1,-1.618,0],[0,-1,1.618],[0,1,1.618],[0,-1,-1.618],[0,1,-1.618],[1.618,0,-1],[1.618,0,1],[-1.618,0,-1],[-1.618,0,1]],u=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]],f=d=>{let p=Math.hypot(...d);return d.map(y=>y/p)},m=(d,p)=>f([d[0]+p[0],d[1]+p[1],d[2]+p[2]]),g=u.map(d=>d.map(p=>f(h[p])));for(let d=0;d<r;d++)g=g.flatMap(([p,y,v])=>{let S=m(p,y),A=m(y,v),b=m(v,p);return[[p,S,b],[S,y,A],[b,A,v],[S,A,b]]});let x=d=>{let p=e*(1+(sf(l,Math.round(d[0]*50),Math.round(d[1]*50),Math.round(d[2]*50))-.5)*2*o);return[t[0]+d[0]*p,t[1]+d[1]*p*a,t[2]+d[2]*p]};for(let d of g){let[p,y,v]=d.map(x),S=(p[1]+y[1]+v[1])/3<t[1]-e*a*.25;this.tri(p,y,v,S?i.map(A=>A*.78):i,n)}return this}cone(t,e,i,n,r,a=1,o=0){let l=h=>{let u=h/n*Math.PI*2+o;return[t[0]+Math.cos(u)*e,t[1],t[2]+Math.sin(u)*e]},c=[t[0],t[1]+i,t[2]];for(let h=0;h<n;h++)this.tri(l(h+1),l(h),c,r,a),this.tri(l(h),l(h+1),t,r.map(u=>u*.6),a);return this}box(t,e,i,n,r,a,o,l=0){let c=[t,e,i],h=[n,e,i],u=[n,r,i],f=[t,r,i],m=[t,e,a],g=[n,e,a],x=[n,r,a],d=[t,r,a];return this.quad(h,c,f,u,o,l),this.quad(m,g,x,d,o,l),this.quad(c,m,d,f,o,l),this.quad(g,h,u,x,o,l),this.quad(f,d,x,u,o,l),this.quad(c,h,g,m,o,l),this}get count(){return this.p.length/3}build(t=new Le){return t.setAttribute("position",new ue(Float32Array.from(this.p),3)),t.setAttribute("aN",new ue(Int8Array.from(this.n),4,!0)),t.setAttribute("aC",new ue(Uint8Array.from(this.c),4,!0)),t}};var lt={OAK:0,BIRCH:1,PINE:2,SPRUCE:3,PALM:4,ACACIA:5,KAPOK:6,MAPLE:7,DEAD:8,CACTUS:9,WILLOW:10,SPIRE:11,SHROOM:12,BUSH:13,ROCK:14,CRYSTAL:15,REED:16,FERN:17,GRASS:18},$i=19;var ge=[255,255,255],Rn=[112,78,52],yr=[84,60,44],hf=[214,204,186],Jn=[122,112,100],ae=()=>new xi,te=s=>[s,s,s],Ex={[lt.OAK]:[()=>ae().tube([0,0,0],[.1,2.6,0],.42,.26,6,Rn).tube([.1,2.2,0],[1.2,3.8,.3],.16,.08,4,Rn).tube([.1,2.3,0],[-1.1,3.7,-.4],.16,.08,4,Rn).blob([0,5.1,0],2.1,ge,1,1,.82,.14,1).blob([1.5,4.1,.5],1.3,te(236),1,0,.8,.16,2).blob([-1.4,4,-.5],1.35,te(228),1,0,.8,.16,3).blob([.1,4,1.4],1.15,te(240),1,0,.8,.16,4),()=>ae().tube([0,0,0],[0,3,0],.4,.28,4,Rn).blob([0,4.7,0],2.35,ge,1,0,.86,.1,1)],[lt.BIRCH]:[()=>ae().tube([0,0,0],[.15,4.6,.05],.22,.12,5,hf).tube([.05,1.5,0],[.09,1.75,0],.235,.225,5,[70,64,60]).tube([.09,2.8,.02],[.1,3,.02],.2,.19,5,[70,64,60]).blob([.15,5.6,0],1.35,ge,1,1,1.25,.14,5).blob([.8,4.4,.4],.85,te(232),1,0,.95,.15,6).blob([-.6,4.2,-.3],.8,te(224),1,0,.95,.15,7),()=>ae().tube([0,0,0],[0,4,0],.22,.14,4,hf).blob([0,5.2,0],1.45,ge,1,0,1.3,.1,5)],[lt.PINE]:[()=>ae().tube([0,0,0],[0,2,0],.32,.24,5,yr).cone([0,1.3,0],2.1,2.9,7,te(212)).cone([0,3,0],1.65,2.6,7,te(232),1,.4).cone([0,4.7,0],1.15,2.7,7,ge,1,.9),()=>ae().tube([0,0,0],[0,1.6,0],.32,.28,3,yr).cone([0,1.3,0],2,3.4,5,te(220)).cone([0,3.6,0],1.35,3.7,5,ge,1,.6)],[lt.SPRUCE]:[()=>ae().tube([0,0,0],[0,1.6,0],.26,.2,5,yr).cone([0,1,0],1.6,2.3,7,te(205)).cone([0,2.3,0],1.3,2.2,7,te(230),1,.4).cone([0,3.6,0],.95,2.6,7,ge,1,.8).cone([0,2.75,0],.72,1.55,7,[236,242,246],0,.4).cone([0,4.65,0],.52,1.6,7,[244,248,250],0,.8),()=>ae().cone([0,.8,0],1.55,3,5,te(215)).cone([0,2.9,0],1.05,3.3,5,ge,1,.5).cone([0,4.3,0],.58,1.95,5,[240,245,248],0,.5)],[lt.PALM]:[()=>{let s=ae().tube([0,0,0],[.5,2.6,0],.26,.2,5,[150,118,78]).tube([.5,2.6,0],[1.3,5.2,0],.2,.15,5,[160,126,84]);for(let t=0;t<8;t++){let e=t/8*6.283+.2,i=Math.cos(e),n=Math.sin(e),r=[1.3,5.25,0],a=[1.3+i*1.5,5.9,n*1.5],o=[1.3+i*2.9,4.8-t%2*.4,n*2.9],l=.42,c=[a[0]-n*l,a[1]-.12,a[2]+i*l],h=[a[0]+n*l,a[1]-.12,a[2]-i*l];for(let u of[[r,c,a],[r,a,h],[c,o,a],[a,o,h]])s.tri(u[0],u[1],u[2],ge,1),s.tri(u[2],u[1],u[0],te(180),1)}return s.blob([1.3,5.05,0],.32,[128,84,48],0,0,.9,.1,8)},()=>{let s=ae().tube([0,0,0],[1.2,5,0],.26,.17,3,[156,122,82]);for(let t=0;t<6;t++){let e=t/6*6.283,i=Math.cos(e),n=Math.sin(e),r=[1.2,5.4,0],a=[1.2+i*2.8,4.7,n*2.8],o=[1.2+i*1.4-n*.55,5.6,n*1.4+i*.55],l=[1.2+i*1.4+n*.55,5.6,n*1.4-i*.55];s.tri(r,o,a,ge,1),s.tri(r,a,l,ge,1),s.tri(a,o,r,te(180),1),s.tri(l,a,r,te(180),1)}return s}],[lt.ACACIA]:[()=>ae().tube([0,0,0],[.3,2.4,.1],.3,.2,5,Rn).tube([.3,2.4,.1],[1.7,4,.5],.17,.08,4,Rn).tube([.3,2.4,.1],[-1.2,4,-.6],.17,.08,4,Rn).blob([1.5,4.4,.4],1.75,ge,1,0,.3,.12,9).blob([-1.1,4.5,-.6],1.7,te(238),1,0,.3,.12,10).blob([.2,4.9,0],1.9,te(248),1,0,.3,.12,11),()=>ae().tube([0,0,0],[.2,4,0],.28,.16,3,Rn).blob([.1,4.6,0],2.8,ge,1,0,.28,.1,9)],[lt.KAPOK]:[()=>{let s=ae().tube([0,0,0],[.1,6.4,0],.55,.34,6,[126,104,80]);for(let t=0;t<4;t++){let e=t*1.571+.4,i=Math.cos(e),n=Math.sin(e);s.tri([i*1.3,0,n*1.3],[i*.3-n*.22,0,n*.3+i*.22],[i*.3,2,n*.3],[116,94,72],0),s.tri([i*.3+n*.22,0,n*.3-i*.22],[i*1.3,0,n*1.3],[i*.3,2,n*.3],[104,84,66],0)}return s.blob([0,8,0],2.7,ge,1,1,.62,.14,12).blob([1.9,6.7,.6],1.6,te(226),1,0,.6,.14,13).blob([-1.7,6.5,-.9],1.7,te(216),1,0,.6,.14,14).tube([1.7,6.2,.7],[1.75,3.6,.7],.05,.03,3,te(200),1)},()=>ae().tube([0,0,0],[0,6.2,0],.6,.36,4,[120,98,76]).blob([0,7.6,0],3,ge,1,0,.62,.1,12)],[lt.MAPLE]:[()=>ae().tube([0,0,0],[0,2.4,0],.36,.24,6,[96,66,50]).tube([0,2,0],[.9,3.3,-.4],.14,.08,4,[96,66,50]).blob([0,4.8,0],1.95,ge,1,1,.95,.15,15).blob([1.2,3.8,-.5],1.2,te(234),1,0,.85,.16,16).blob([-1.2,3.8,.4],1.25,te(226),1,0,.85,.16,17),()=>ae().tube([0,0,0],[0,2.8,0],.36,.26,4,[96,66,50]).blob([0,4.5,0],2.15,ge,1,0,.95,.1,15)],[lt.DEAD]:[()=>ae().tube([0,0,0],[.2,2.5,0],.3,.17,5,Jn).tube([.2,2.5,0],[.9,4.4,.3],.16,.02,4,Jn).tube([.2,2.3,0],[-1,3.8,-.5],.13,.02,4,Jn).tube([.1,1.6,0],[.5,2.7,-1],.1,.02,3,Jn).tube([.55,3.4,.15],[-.1,4.4,.5],.08,.01,3,Jn),()=>ae().tube([0,0,0],[.4,4.2,0],.28,.02,3,Jn).tube([.15,2,0],[-1,3.7,-.4],.13,.01,3,Jn)],[lt.CACTUS]:[()=>ae().tube([0,0,0],[0,3.2,0],.34,.3,7,ge,.5,!0).tube([0,1.3,0],[.95,1.45,0],.2,.2,6,te(235),.5).tube([.92,1.3,0],[.95,2.5,0],.2,.17,6,te(235),.5,!0).tube([0,1.8,0],[-.8,1.95,.1],.18,.18,6,te(225),.5).tube([-.8,1.8,.1],[-.82,2.8,.1],.18,.15,6,te(225),.5,!0),()=>ae().tube([0,0,0],[0,3.2,0],.36,.3,4,ge,.5,!0).tube([.7,1.3,0],[.85,2.5,0],.24,.18,3,te(230),.5,!0)],[lt.WILLOW]:[()=>{let s=ae().tube([0,0,0],[.2,2.8,0],.48,.3,6,yr).blob([.1,4.2,0],2.1,ge,1,1,.62,.14,18);for(let t=0;t<9;t++){let e=t/9*6.283,i=Math.cos(e)*1.95,n=Math.sin(e)*1.95,r=1+t%3*.4;s.tri([i*.9-n*.24,4,n*.9+i*.24],[i*1.12,r,n*1.12],[i*.9+n*.24,4,n*.9-i*.24],te(215),1),s.tri([i*.9+n*.24,4,n*.9-i*.24],[i*1.12,r,n*1.12],[i*.9-n*.24,4,n*.9+i*.24],te(185),1)}return s},()=>ae().tube([0,0,0],[0,2.8,0],.46,.32,4,yr).blob([0,3.5,0],2.3,ge,1,0,.85,.1,18)],[lt.SPIRE]:[()=>{let s=ae().tube([0,0,0],[0,2.2,0],.26,.2,5,[70,52,92]);for(let t=0;t<4;t++){let e=1.6+t*1.25,i=1.55-t*.34;for(let n=0;n<5;n++){let r=n/5*6.283+t*.7,a=Math.cos(r),o=Math.sin(r),l=[a*i,e-.25,o*i];s.tri([-o*.32,e+.5,a*.32],l,[o*.32,e+.5,-a*.32],te(255-t*6),1),s.tri([o*.32,e+.4,-a*.32],l,[-o*.32,e+.4,a*.32],te(170),1)}}return s.cone([0,1.7,0],.62,5.6,6,te(230))},()=>ae().tube([0,0,0],[0,1.6,0],.26,.22,3,[70,52,92]).cone([0,1.3,0],1.45,2.6,5,te(225)).cone([0,3,0],.9,4.2,5,ge,1,.6)],[lt.SHROOM]:[()=>ae().tube([0,0,0],[.1,2.4,0],.36,.26,7,[232,222,206]).blob([.1,2.7,0],1.6,ge,.5,1,.48,.05,19).blob([.75,3.35,.45],.24,[250,246,232],0,0,.6,.1,20).blob([-.6,3.4,.3],.2,[250,246,232],0,0,.6,.1,21).blob([.1,3.42,-.7],.22,[250,246,232],0,0,.6,.1,22),()=>ae().tube([0,0,0],[0,2.3,0],.34,.26,4,[232,222,206]).blob([0,2.7,0],1.6,ge,.5,0,.5,.05,19)],[lt.BUSH]:[()=>ae().blob([0,.55,0],.75,ge,1,0,.8,.18,23).blob([.55,.4,.25],.5,te(232),1,0,.8,.18,24).blob([-.45,.38,-.3],.48,te(224),1,0,.8,.18,25),()=>ae().blob([0,.5,0],.9,ge,1,0,.7,.15,23)],[lt.ROCK]:[()=>ae().blob([0,.25,0],.75,ge,.4,0,.7,.28,26).blob([.6,.1,.35],.38,te(228),.4,0,.7,.28,27),()=>ae().blob([0,.25,0],.8,ge,.4,0,.7,.28,26)],[lt.CRYSTAL]:[()=>{let s=ae();for(let[t,e,i,n,r,a,o]of[[0,0,3.1,.42,.2,.1,255],[.5,.2,2,.3,.8,.3,232],[-.45,.25,1.8,.28,-.7,.3,240],[.1,-.5,1.4,.24,.15,-.7,222]]){let l=[t+r,i,e+a],c=[t+r*.72,i*.72,e+a*.72];s.tube([t,0,e],c,n*.75,n,5,te(o),.5).tube(c,l,n,0,5,te(Math.min(255,o+14)),.5)}return s},()=>ae().tube([0,0,0],[.15,2.9,.1],.5,0,4,ge,.5).tube([.4,0,.2],[.9,1.7,.4],.32,0,3,te(235),.5)],[lt.REED]:[()=>{let s=ae();for(let t=0;t<9;t++){let e=t*2.4,i=.12+t%4*.12,n=Math.cos(e)*i,r=Math.sin(e)*i,a=1.1+t%3*.35,o=.18*Math.cos(e),l=.18*Math.sin(e);s.tri([n-.05,0,r],[n+.05,0,r],[n+o,a,r+l],ge,1),s.tri([n+.05,0,r],[n-.05,0,r],[n+o,a,r+l],te(200),1),t%3===0&&s.tube([n+o*.85,a*.85,r+l*.85],[n+o,a+.12,r+l],.06,.05,4,[104,70,44],0,!0)}return s},()=>ae().cone([0,0,0],.4,1.3,3,ge)],[lt.FERN]:[()=>{let s=ae();for(let t=0;t<7;t++){let e=t/7*6.283,i=Math.cos(e),n=Math.sin(e),r=[i*.5,.62,n*.5],a=[i*1.05,.28,n*1.05],o=[r[0]-n*.2,r[1]-.05,r[2]+i*.2],l=[r[0]+n*.2,r[1]-.05,r[2]-i*.2];for(let c of[[[0,.05,0],o,r],[[0,.05,0],r,l],[o,a,r],[r,a,l]])s.tri(c[0],c[1],c[2],ge,1),s.tri(c[2],c[1],c[0],te(190),1)}return s},()=>ae().cone([0,0,0],.85,.6,5,ge)],[lt.GRASS]:[()=>{let s=ae();for(let t=0;t<6;t++){let e=t*1.9+.3,i=.1+t%3*.09,n=Math.cos(e)*i,r=Math.sin(e)*i,a=.32+t%3*.14,o=.055,l=Math.cos(e+1.3)*o,c=Math.sin(e+1.3)*o;s.tri([n-l,0,r-c],[n+l,0,r+c],[n*1.7,a,r*1.7],te(255-t%3*16),1)}return s},null]};function Io(){let s=[];for(let t=0;t<19;t++)s.push(Ex[t].map(e=>e?e():null));return s}function uf(){let s=[255,255,255];return ae().blob([0,1.4,0],7,s,0,1,.72,.05,31).blob([8,0,1.4],5.2,s,0,1,.66,.05,32).blob([-7.6,0,-1],5.4,s,0,1,.64,.05,33).blob([-14.2,-1,.6],3.2,s,0,0,.7,.04,35)}var Tx=90,Po=class{constructor(){let t=uf().build(new Gn);this.data=new Float32Array(Tx*8),this.buf=new Hn(this.data,8,1),this.buf.setUsage(Xn),t.setAttribute("a0",new on(this.buf,4,0)),t.setAttribute("a1",new on(this.buf,4,4)),this.geo=t;let e=vr(!1);e.uniforms={...e.uniforms,uZoom:{value:1},uVex:{value:1},uWind:{value:0},uDetail:{value:0},uSky:this.sky={value:new z},uGnd:this.gnd={value:new z},uSun:this.sun={value:new z},uShadowInfo:{value:new Me(1,1,1,0)}},this.mesh=new be(t,e),this.mesh.frustumCulled=!1,this.t=0}setWorld(t){this.S=t.m.side,this.relief=t.m.relief,this.seed=t.m.seed}update(t,e,i,n){this.t+=t;let r=e.cur,a=this.S,o=a/2,l=Math.max(2.2,r.D/260),c=52,h=Math.max(0,Math.log2(l)),u=Math.floor(h),f=h-u,m=c*2**u,g=Math.min(a*.75,Math.max(r.D*1.6,560)),x=(this.relief*1.02+30)*Jt.uVex.value,d=0,p=this.t*1.6*l,y=Math.ceil((r.x-g-p)/m),v=Math.floor((r.x+g-p)/m),S=Math.ceil((r.z-g)/m),A=Math.floor((r.z+g)/m),b=this.data,_=n.clouds;for(let M=S;M<=A&&d<_;M++)for(let R=y;R<=v&&d<_;R++){let T=fe(this.seed+5+u*13,R,M);if(T>.6)continue;let P=(R|M)&1?1-Ht(.5,1,f):1,D=R*m+p+(fe(this.seed+6,R,M)-.5)*m*.8,L=M*m+(fe(this.seed+7,R,M)-.5)*m*.8,U=Math.max(Math.abs(D),Math.abs(L));if(U>o*.97)continue;let O=2**h*(.5+T*.8)*Ht(0,.12,(o-U)/o)*Ht(0,.15,1-Math.hypot(D-r.x,L-r.z)/(g*1.1))*P;if(O<.3*2**h)continue;let V=d*8;b[V]=D,b[V+1]=x*(.9+.25*fe(this.seed+8,R,M)),b[V+2]=L,b[V+3]=O,b[V+4]=(fe(this.seed+9,R,M)-.5)*.8,b[V+5]=20,b[V+6]=16777215,b[V+7]=0,d++}this.geo.instanceCount=d,this.mesh.visible=d>0&&!(e.alt<x*.2&&r.pitch>1.2),this.buf.clearUpdateRanges(),this.buf.addUpdateRange(0,d*8),this.buf.needsUpdate=!0,this.sky.value.copy(Jt.uSky.value).multiplyScalar(1.5),this.gnd.value.copy(Jt.uSky.value).multiplyScalar(.95),this.sun.value.copy(Jt.uSun.value).multiplyScalar(.62)}};var wc=s=>[parseInt(s.slice(1,3),16),parseInt(s.slice(3,5),16),parseInt(s.slice(5,7),16)],Xe=(s,t,e,i,n,r,a,o,l,c={})=>({name:s,tones:t.map(wc),side:wc(e),tex:i,density:n,trees:r,small:a,grass:o,tuft:wc(l),...c}),ai=[Xe("Ocean",["#c9a86a","#b89a62","#8f9a78"],"#7f6a4c",[0,0,1],0,[],[[lt.ROCK,1]],0,"#4f8a5a"),Xe("Beach",["#ecd08c","#e3c27a","#f3dca0"],"#b98f56",[0,0,1],.08,[[lt.PALM,1]],[[lt.ROCK,.6],[lt.BUSH,.4]],.03,"#a8b257"),Xe("Grassland",["#84a83f","#719a3b","#9ab84c"],"#8a6236",[1,0,0],.1,[[lt.OAK,.6],[lt.BIRCH,.4]],[[lt.BUSH,.7],[lt.ROCK,.3]],.75,"#8fb648"),Xe("Forest",["#5e9a3a","#4d8a37","#73ab41"],"#7a5634",[1,0,0],.72,[[lt.OAK,.55],[lt.PINE,.25],[lt.BIRCH,.2]],[[lt.BUSH,.45],[lt.FERN,.45],[lt.ROCK,.1]],.6,"#6fae40"),Xe("Autumn grove",["#b08c36","#9d7a30","#c29a3e"],"#7a4f2c",[1,0,0],.66,[[lt.MAPLE,.75],[lt.BIRCH,.25]],[[lt.BUSH,.6],[lt.FERN,.3],[lt.ROCK,.1]],.5,"#d0a040"),Xe("Jungle",["#2f8a3f","#25773a","#46a046"],"#6a4a2c",[1,0,0],.92,[[lt.KAPOK,.5],[lt.PALM,.3],[lt.OAK,.2]],[[lt.FERN,.7],[lt.BUSH,.3]],.85,"#3fae4c"),Xe("Savanna",["#c9ac4e","#b99a43","#d9bd5e"],"#9a6a3a",[.8,0,.2],.14,[[lt.ACACIA,.85],[lt.DEAD,.15]],[[lt.BUSH,.6],[lt.ROCK,.4]],.7,"#dcc062"),Xe("Desert",["#e6b765","#dca957","#efc87a"],"#c07c42",[0,0,1],.07,[[lt.CACTUS,.85],[lt.DEAD,.15]],[[lt.ROCK,.8],[lt.BUSH,.2]],.02,"#b9a452"),Xe("Badlands",["#c96f3c","#b75d33","#dc8a4c"],"#a24a2c",[0,.5,.5],.05,[[lt.DEAD,.6],[lt.CACTUS,.4]],[[lt.ROCK,1]],.05,"#c2954a"),Xe("Swamp",["#5a7038","#4a6034","#6d8240"],"#4c3c28",[1,0,0],.5,[[lt.WILLOW,.8],[lt.DEAD,.2]],[[lt.REED,.7],[lt.FERN,.3]],.8,"#7c9444"),Xe("Taiga",["#4c7f55","#3f6f4c","#5f9162"],"#6b523a",[1,0,0],.78,[[lt.PINE,.7],[lt.SPRUCE,.3]],[[lt.BUSH,.4],[lt.FERN,.3],[lt.ROCK,.3]],.35,"#5c9560"),Xe("Tundra",["#a3a877","#92996d","#b9bc8c"],"#7d6d58",[.7,.3,0],.06,[[lt.SPRUCE,.6],[lt.DEAD,.4]],[[lt.ROCK,.7],[lt.BUSH,.3]],.3,"#b4b577"),Xe("Snowfield",["#edf0ee","#dfe7ea","#f8f7f0"],"#8f97a3",[0,0,0],.12,[[lt.SPRUCE,.9],[lt.CRYSTAL,.1]],[[lt.ROCK,1]],0,"#dfe6e6"),Xe("Alpine",["#80675a","#715a50","#927868"],"#5f4b45",[0,1,0],.05,[[lt.SPRUCE,.7],[lt.PINE,.3]],[[lt.ROCK,1]],.06,"#8f9a5a"),Xe("Ashland",["#4a4348","#3d373d","#5a5054"],"#332c31",[0,.7,.3],.1,[[lt.DEAD,1]],[[lt.ROCK,1]],.02,"#6d5b56"),Xe("Gloam",["#3aa79a","#2f9490","#55bda6"],"#4a3a63",[1,0,0],.5,[[lt.SPIRE,.75],[lt.SHROOM,.25]],[[lt.CRYSTAL,.25],[lt.FERN,.75]],.85,"#4fd0b8",{strange:!0}),Xe("Glasswood",["#c78fb4","#b87ca8","#d8a6c4"],"#6d4a78",[.4,0,.6],.4,[[lt.CRYSTAL,.5],[lt.SHROOM,.5]],[[lt.CRYSTAL,.6],[lt.BUSH,.4]],.4,"#e6a6cf",{strange:!0})],$t={OCEAN:0,BEACH:1,GRASS:2,FOREST:3,AUTUMN:4,JUNGLE:5,SAVANNA:6,DESERT:7,BADLANDS:8,SWAMP:9,TAIGA:10,TUNDRA:11,SNOW:12,ALPINE:13,ASH:14,GLOAM:15,GLASS:16},ff=(s,t)=>s<-.5?$t.SNOW:s<-.22?t>-.12?$t.TAIGA:$t.TUNDRA:s<.36?t>.02?$t.FOREST:$t.GRASS:t<-.2?$t.DESERT:t<.18?$t.SAVANNA:$t.JUNGLE;var Ac=1,oi=-1e4,Ds=[{id:"small",name:"Small",side:512,N:192,relief:78,freq:2.1,plates:5,lakes:2,vents:1,note:"A pocket valley. Loads fastest."},{id:"medium",name:"Medium",side:1024,N:256,relief:105,freq:2.5,plates:7,lakes:3,vents:1,note:"A small country."},{id:"large",name:"Large",side:2048,N:320,relief:140,freq:3,plates:9,lakes:5,vents:2,note:"Several regions to rule."},{id:"massive",name:"Massive",side:4096,N:384,relief:185,freq:3.8,plates:12,lakes:7,vents:3,note:"Continents start to show."},{id:"immense",name:"Immense",side:8192,N:448,relief:240,freq:4.6,plates:16,lakes:9,vents:4,note:"Half an hour to walk across."},{id:"titanic",name:"Titanic",side:16384,N:512,relief:310,freq:5.6,plates:21,lakes:12,vents:5,note:"Oceans, ranges and long rivers."},{id:"colossal",name:"Colossal",side:32768,N:640,relief:400,freq:7,plates:28,lakes:16,vents:7,note:"Two hours to walk across. Slowest to form."}],pn=s=>Ds.find(t=>t.id===s)||Ds[0],Sr=()=>({seed:"cardboard",size:"medium",land:.68,mountains:.5,heat:0,rain:0,strange:.25}),Ls=[1,1,0,-1,-1,-1,0,1],Ns=[0,1,1,1,0,-1,-1,-1],df=[1,1.4142136,1,1.4142136,1,1.4142136,1,1.4142136];function pf(s,t,e,i,n,r){let a=t*t,o=new Uint8Array(a),l=new Float32Array(a+1),c=new Int32Array(a+1),h=0,u=0,f=(d,p)=>{let y=++h;for(;y>1;){let v=y>>1;if(l[v]<=d)break;l[y]=l[v],c[y]=c[v],y=v}l[y]=d,c[y]=p},m=()=>{let d=c[1],p=l[h],y=c[h--],v=1;for(;;){let S=v<<1;if(S>h||(S<h&&l[S+1]<l[S]&&S++,l[S]>=p))break;l[v]=l[S],c[v]=c[S],v=S}return l[v]=p,c[v]=y,d},g=!1,x=0;for(let d=0;d<a;d++)s[d]<s[x]&&(x=d),s[d]<=0&&(g=!0,o[d]=1,e[d]=s[d],i[d]=0,r[d]=d,n[u++]=d);if(!g)o[x]=1,e[x]=s[x],i[x]=s[x],r[x]=x,f(e[x],x);else for(let d=0;d<a;d++)if(s[d]<=0){let p=d%t,y=d/t|0,v=!1;for(let S=0;S<8;S+=2){let A=p+Ls[S],b=y+Ns[S];if(A>=0&&b>=0&&A<t&&b<t&&s[b*t+A]>0){v=!0;break}}v&&f(0,d)}for(;h>0;){let d=m(),p=d%t,y=d/t|0,v=s[d]<=0?0:e[d];(s[d]>0||!g)&&(n[u++]=d);for(let S=0;S<8;S++){let A=p+Ls[S],b=y+Ns[S];if(A<0||b<0||A>=t||b>=t)continue;let _=b*t+A;o[_]||(o[_]=1,e[_]=Math.max(s[_],v+.0015*df[S]),i[_]=Math.max(s[_],i[d]),f(e[_],_))}}for(let d=0;d<u;d++){let p=n[d];if(r[p]===p&&(s[p]<=0||p===x))continue;let y=p%t,v=p/t|0,S=p,A=0;for(let b=0;b<8;b++){let _=y+Ls[b],M=v+Ns[b];if(_<0||M<0||_>=t||M>=t)continue;let R=M*t+_,T=s[R]<=0?Math.min(0,e[R]):e[R],P=(e[p]-T)/df[b];P>A&&(A=P,S=R)}r[p]=S}return u}function Mr(s,t,e=1){let i=[];for(let r=0;r<s.length;r+=e)i.push(s[r]);let n=Float32Array.from(i).sort();return n[Pt(Math.floor(t*(n.length-1)),0,n.length-1)]}function Rx(s,t,e){let i=new Float32Array(s.length);for(let n=0;n<e;n++){for(let r=0;r<t;r++)for(let a=0;a<t;a++){let o=r*t+a;i[o]=(s[r*t+Math.max(0,a-1)]+2*s[o]+s[r*t+Math.min(t-1,a+1)])/4}for(let r=0;r<t;r++)for(let a=0;a<t;a++)s[r*t+a]=(i[Math.max(0,r-1)*t+a]+2*i[r*t+a]+i[Math.min(t-1,r+1)*t+a])/4}}function Cx(s,t,e){let i=new Float32Array(s.length);for(let n=0;n<e;n++){i.set(s);for(let r=1;r<t-1;r++)for(let a=1;a<t-1;a++){let o=r*t+a;if(i[o]<=0)continue;let l=(2*(i[o-1]+i[o+1]+i[o-t]+i[o+t])+i[o-t-1]+i[o-t+1]+i[o+t-1]+i[o+t+1])/12;s[o]=Math.max(.05,i[o]+(l-i[o])*.55)}}}function mf(s,t=()=>{}){let e={...Sr(),...s},i=pn(e.size),{N:n,side:r,relief:a,freq:o}=i,l=n*n,c=r/(n-1),h=rf(e.seed),u=new To(h^5370206),f=new Float32Array(l),m=new Float32Array(l),g=new Float32Array(l),x=new Float32Array(l),d=[];for(let q=0;q<i.plates;q++){let I,at,xt;do I=u.range(-1,1),at=u.range(-1,1),xt=I*I+at*at;while(xt>1||xt<.1);d.push([u.next()*o,u.next()*o,I,at])}let p=.16+e.mountains*.2;for(let q=0;q<n;q++)for(let I=0;I<n;I++){let at=q*n+I,xt=I/(n-1)*o,Mt=q/(n-1)*o,it=xt+.3*Oi(h+11,xt*1.3,Mt*1.3,3),Lt=Mt+.3*Oi(h+12,xt*1.3,Mt*1.3,3),_t=null,Rt=null,C=1e9,w=1e9;for(let K of d){let mt=(K[0]-it)*(K[0]-it)+(K[1]-Lt)*(K[1]-Lt);mt<C?(w=C,Rt=_t,C=mt,_t=K):mt<w&&(w=mt,Rt=K)}let k=Rt[0]-_t[0],ot=Rt[1]-_t[1],nt=Math.sqrt(k*k+ot*ot)||1,ft=(w-C)/(2*nt),pt=((_t[2]-Rt[2])*k+(_t[3]-Rt[3])*ot)/nt,J=ft/p;m[at]=Math.max(0,pt+.15)/((1+J*J)*(1+J*J)),g[at]=Oi(h+21,it*.8,Lt*.8,5)}let y=Math.max(Mr(m,.985,3),.05);for(let q=0;q<l;q++)m[q]=Math.min(1.15,m[q]/y);for(let q=0;q<l;q++)g[q]+=.4*m[q];let v=Mr(g,1-Pt(e.land,.1,.92)),S=.001,A=.001;for(let q=0;q<l;q++){let I=g[q]-v;I>S&&(S=I),-I>A&&(A=-I)}let b=.35+.75*e.mountains;for(let q=0;q<n;q++)for(let I=0;I<n;I++){let at=q*n+I,xt=I/(n-1)*o,Mt=q/(n-1)*o,it=g[at]-v;if(it>0){let Lt=it/S,_t=Ht(0,.3,Lt),Rt=lf(h+31,xt*2.6,Mt*2.6,5);f[at]=a*(.02*Ht(0,.05,Lt)+.12*Lt+.07*_t*(.5+Oi(h+32,xt*3,Mt*3,4))+b*_t*m[at]*(.28+.85*Rt))}else{let Lt=-it/A;f[at]=-a*(.03*Ht(0,.08,Lt)+.2*Lt)-.3}}t("land",f,null);let _=[];for(let q=0,I=0;q<i.vents&&I<400;I++){let at=Math.floor(u.range(.1,.9)*n),xt=Math.floor(u.range(.1,.9)*n),Mt=f[xt*n+at];Mt<a*.03||Mt>a*.5||(_.push([at,xt,n/o*u.range(.16,.24),a*u.range(.4,.62)]),q++)}for(let[q,I,at,xt]of _)for(let Mt=Math.max(0,Math.floor(I-at*1.5));Mt<Math.min(n,I+at*1.5);Mt++)for(let it=Math.max(0,Math.floor(q-at*1.5));it<Math.min(n,q+at*1.5);it++){let Lt=Math.sqrt((it-q)*(it-q)+(Mt-I)*(Mt-I))/at*(1+.55*Oi(h+35,it/at*1.6,Mt/at*1.6,3));if(Lt>=1)continue;let _t=Mt*n+it,Rt=(1-Lt)*(1-Lt)*(.55+.45*(1-Lt));f[_t]>-a*.02&&(f[_t]=Math.max(f[_t],f[_t]*Lt+xt*(Lt<.13?.62:Rt/.71))),x[_t]=Math.max(x[_t],1-Lt)}let M=new Float32Array(l),R=new Float32Array(l),T=new Int32Array(l),P=new Int32Array(l),D=new Float32Array(l),L=0,U=9,O=.03,V=Pt(a/r*9,.75,1.5);for(let q=0;q<U;q++){L=pf(f,n,M,R,T,P),D.fill(1);for(let I=L-1;I>=0;I--){let at=T[I];P[at]!==at&&(D[P[at]]+=D[at])}for(let I=0;I<L;I++){let at=T[I],xt=P[at];if(at===xt||f[at]<=0)continue;let Mt=O*Math.sqrt(D[at]),it=Math.max(f[xt],.02),Lt=(Math.max(f[at],M[at]-.4)+m[at]*a*.012+Mt*it)/(1+Mt),_t=at%n!==xt%n&&Math.abs(at-xt)!==1?1.4142136:1,Rt=it+V*c*_t*1.1;Lt>Rt&&(Lt=Rt),f[at]=Math.max(Lt,.05)}Cx(f,n,q===U-1?3:1),q===3&&t("erode",f,null)}for(let q=0,I=0;q<i.lakes&&I<900;I++){let at=Math.floor(u.range(.08,.92)*n),xt=Math.floor(u.range(.08,.92)*n),Mt=xt*n+at;if(f[Mt]<a*.03||f[Mt]>a*.35||m[Mt]>.5)continue;let it=n/o*u.range(.06,.13),Lt=Math.min(a*.09,3+it*c*.05);q++;for(let _t=Math.max(0,Math.floor(xt-it));_t<Math.min(n,xt+it);_t++)for(let Rt=Math.max(0,Math.floor(at-it));Rt<Math.min(n,at+it);Rt++){let C=Math.sqrt((Rt-at)*(Rt-at)+(_t-xt)*(_t-xt))/it+.25*Be(h+41,Rt/it*1.5,_t/it*1.5);if(C>=1)continue;let w=_t*n+Rt,k=1-C*C;f[w]>0&&(f[w]=Math.max(.3,Math.min(f[w],f[Mt]+Lt)-Lt*k*k*1.6))}}L=pf(f,n,M,R,T,P),D.fill(1);let B=new Float32Array(l).fill(oi);for(let q=0;q<l;q++)if(f[q]>0){let I=R[q]-f[q];I>.45?B[q]=R[q]:I>0&&(f[q]=R[q])}let j=q=>B[q]>oi,X=new Float32Array(l),$=new Float32Array(l);for(let q=0;q<n;q++){let I=.6;for(let at=0;at<n;at++){let xt=q*n+at,Mt=Math.max(0,f[xt]),it=at?Math.max(0,Mt-Math.max(0,f[xt-1]))/a:0;(f[xt]<=0||j(xt))&&(I+=(1-I)*6/n);let Lt=I*(1.4/n+it*2.2);I=Math.max(0,I-Lt),$[xt]=I*.6+Lt*9}}Rx($,n,4+(n>>6));let gt=Mr($,.5,2),Tt=Math.max(.001,Mr($,.9,2)-Mr($,.1,2)),Zt=fe(h,5,5)<.5?1:-1;for(let q=0;q<n;q++)for(let I=0;I<n;I++){let at=q*n+I,xt=I/(n-1)*o,Mt=q/(n-1)*o;$[at]=Pt(($[at]-gt)/Tt*.7+.85*Oi(h+51,xt*1.6,Mt*1.6,4)+e.rain*.9+.05,-1,1),X[at]=Pt(e.heat*.9+.12+Zt*(q/(n-1)-.5)*1.35+.5*Oi(h+52,xt*1.2,Mt*1.2,3)-Math.max(0,f[at])/a*.85,-1,1)}for(let q=0;q<l;q++)D[q]=.35+.65*($[q]+1);for(let q=L-1;q>=0;q--){let I=T[q];P[I]!==I&&(D[P[I]]+=D[I])}let Q=130*Math.sqrt(n/192)*(1-.35*e.rain),G=new Float32Array(l),Y=new Float32Array(l),rt=q=>.8*Math.sqrt(Math.sqrt(D[q]*c*c))+.8;for(let q=0;q<L;q++){let I=T[q];if(f[I]<=0){G[I]=0;continue}if(j(I)){G[I]=R[I];continue}G[I]=Math.max(f[I]-.35-.05*rt(I),G[P[I]]),D[I]>=Q&&(Y[I]=D[I])}let et=new Float32Array(l),ct=new Float32Array(l),Ot=new Int32Array(l).fill(-1);for(let q=0;q<l;q++)if(et[q]=q%n+(fe(h+61,q,0)-.5)*.7,ct[q]=(q/n|0)+(fe(h+62,q,0)-.5)*.7,Y[q]&&P[q]!==q){let I=P[q];(Ot[I]<0||D[Ot[I]]<D[q])&&(Ot[I]=q)}for(let q=0;q<3;q++)for(let I=0;I<L;I++){let at=T[I];if(!Y[at])continue;let xt=P[at],Mt=Ot[at];Mt>=0&&(et[at]=.5*et[at]+.25*(et[xt]+et[Mt]),ct[at]=.5*ct[at]+.25*(ct[xt]+ct[Mt]))}let bt=[],Gt=[],It=[],kt=r/2;for(let q=0;q<L;q++){let I=T[q];if(!Y[I])continue;let at=P[I];at!==I&&(bt.push(et[I]*c-kt,ct[I]*c-kt,G[I],et[at]*c-kt,ct[at]*c-kt,G[at],rt(I)/2,rt(at)/2),Gt.push(I),It.push(at))}let xe={n:Gt.length,data:Float32Array.from(bt),from:Int32Array.from(Gt),to:Int32Array.from(It),qMin:Q},jt=new Uint8Array(l),Re=new Uint8Array(l);for(let q=0;q<n;q++)for(let I=0;I<n;I++){let at=q*n+I,xt=f[at],Mt=I/(n-1)*o,it=q/(n-1)*o,Lt=f[q*n+Math.min(n-1,I+1)]-f[q*n+Math.max(0,I-1)],_t=f[Math.min(n-1,q+1)*n+I]-f[Math.max(0,q-1)*n+I],Rt=Math.sqrt(Lt*Lt+_t*_t)/(2*c);Re[at]=Pt(Math.round((.75*m[at]*Ht(.12,.5,xt/a)+.5*Ht(.25,.9,Rt))*255),0,255);let C,w=X[at],k=$[at],ot=xt/a;if(xt<=0)C=$t.OCEAN;else{let nt=!1;if(xt<1.4+a*.012)for(let pt=0;pt<8&&!nt;pt++){let J=I+Ls[pt]*2,K=q+Ns[pt]*2;J>=0&&K>=0&&J<n&&K<n&&f[K*n+J]<=0&&(nt=!0)}let ft=Oi(h+71,Mt*1.7,it*1.7,3);x[at]>.4+.5*ft?C=$t.ASH:ot>.6+.1*w||Rt>.85&&ot>.2?C=w<.02&&ot>.42?$t.SNOW:$t.ALPINE:nt&&w>-.45?C=$t.BEACH:ft>.62-.6*e.strange&&e.strange>0?C=w>.3?$t.GLASS:$t.GLOAM:w<-.5?C=$t.SNOW:w<-.22?C=k>-.12?$t.TAIGA:$t.TUNDRA:w<.36?C=k>.5&&Rt<.12&&ot<.16?$t.SWAMP:k>.02?Oi(h+72,Mt*2.1,it*2.1,2)>.16&&w<.24?$t.AUTUMN:$t.FOREST:$t.GRASS:C=k<-.2?Oi(h+73,Mt*2,it*2,2)>.12?$t.BADLANDS:$t.DESERT:k<.18?$t.SAVANNA:$t.JUNGLE}jt[at]=C}let Kt=jt.slice();for(let q=1;q<n-1;q++)for(let I=1;I<n-1;I++){let at=q*n+I,xt=0;for(let Mt=0;Mt<8;Mt++)Kt[at+Ns[Mt]*n+Ls[Mt]]===Kt[at]&&xt++;xt<2&&Kt[at]!==$t.OCEAN&&Kt[at+1]!==$t.OCEAN&&(jt[at]=Kt[at+1])}let de=B.slice();for(let q=0;q<2;q++){let I=de.slice();for(let at=0;at<n;at++)for(let xt=0;xt<n;xt++){let Mt=at*n+xt;if(!(I[Mt]>oi||f[Mt]<=0))for(let it=0;it<8;it++){let Lt=xt+Ls[it],_t=at+Ns[it];if(Lt<0||_t<0||Lt>=n||_t>=n)continue;let Rt=I[_t*n+Lt];Rt>oi&&Rt>de[Mt]&&(de[Mt]=Rt)}}}let ne=new Int8Array(l),oe=new Int8Array(l);for(let q=0;q<l;q++)ne[q]=X[q]*127,oe[q]=$[q]*127;let we={version:Ac,params:e,N:n,side:r,relief:a,cell:c,seed:h,floor:-(24+.3*a),H:f,B:jt,W:de,rug:Re,T:ne,M:oe,riv:xe,Q:Y,lev:G};return t("done",f,jt),we}var br=-1e4,Fs=32,gf=0,Ec=1,Tc=2,Us=3,Rc=4,Lo=[0,0,0,br,0],Cc=[Float32Array,Float32Array,Uint8Array,Float32Array,Float32Array],wr=(s,t)=>(s+32768)*65536+(t+32768),Ic=class{constructor(t,e){this.kind=t,this.L=e,this.cell=2**e,this.map=new Map,this.lk=-1,this.lc=null}chunk(t,e){let i=wr(t,e);return i===this.lk?this.lc:(this.lk=i,this.lc=this.map.get(i)||null)}get(t,e){let i=this.chunk(t>>5,e>>5);return i?i[(e&31)*Fs+(t&31)]:Lo[this.kind]}},ji=class s{constructor(){this.layers=[[],[],[],[],[]],this.ops=[],this.buckets=new Map,this.any=!1,this.dirty=new Set,this.opsSent=0,this.opsReset=!1,this.history=[],this.stroke=null}_layer(t,e,i){let n=this.layers[t],r=n.find(a=>a.L===e);return!r&&i&&(r=new Ic(t,e),n.push(r),n.sort((a,o)=>a.L-o.L)),r}_set(t,e,i,n){let r=e>>5,a=i>>5,o=wr(r,a),l=t.map.get(o);if(this.stroke){let c=`${t.kind}|${t.L}|${o}`;this.stroke.chunks.has(c)||this.stroke.chunks.set(c,l?l.slice():null),this.dirty.add(c)}l||(l=new Cc[t.kind](Fs*Fs).fill(Lo[t.kind]),t.map.set(o,l),t.lk=-1),l[(i&31)*Fs+(e&31)]=n,this.any=!0}_put(t,e,i,n){let r=this._layer(t,e,!0);n?r.map.set(i,n):r.map.delete(i),r.lk=-1}_refresh(){for(let t=0;t<5;t++)this.layers[t]=this.layers[t].filter(e=>e.map.size);this.any=this.ops.length>0||this.layers.some(t=>t.length>0)}_sum(t,e,i){let n=0;for(let r of this.layers[t]){let a=e/r.cell,o=i/r.cell,l=Math.floor(a),c=Math.floor(o),h=a-l,u=o-c;n+=(r.get(l,c)*(1-h)+r.get(l+1,c)*h)*(1-u)+(r.get(l,c+1)*(1-h)+r.get(l+1,c+1)*h)*u}return n}lift(t,e){let i=0;for(let n of this.layers[gf]){let r=t/n.cell+.5,a=e/n.cell+.5,o=Math.floor(r),l=Math.floor(a),c=r-o,h=a-l,u=.5*(1-c)*(1-c),f=.5*c*c,m=1-u-f,g=.5*(1-h)*(1-h),x=.5*h*h,d=1-g-x;i+=g*(u*n.get(o-1,l-1)+m*n.get(o,l-1)+f*n.get(o+1,l-1))+d*(u*n.get(o-1,l)+m*n.get(o,l)+f*n.get(o+1,l))+x*(u*n.get(o-1,l+1)+m*n.get(o,l+1)+f*n.get(o+1,l+1))}return i}rough(t,e){return this.layers[Ec].length?Pt(1-this._sum(Ec,t,e),0,1):1}forest(t,e){return this.layers[Rc].length?Pt(this._sum(Rc,t,e),-1,1):0}water(t,e){for(let i of this.layers[Us]){let n=Math.floor(t/i.cell),r=Math.floor(e/i.cell),a=Math.max(i.get(n,r),i.get(n+1,r),i.get(n,r+1),i.get(n+1,r+1));if(a>br)return a}return br}biome(t,e){for(let i of this.layers[Tc]){let n=i.cell*5,r=Math.round(t/i.cell+Be(901,t/n,e/n)*1.1),a=Math.round(e/i.cell+Be(902,t/n,e/n)*1.1),o=i.get(r,a);if(o)return o}return 0}_near(t,e){return this.buckets.get(wr(Math.floor(t/32),Math.floor(e/32)))}opsIn(t,e,i,n){let r=new Set;if(this.ops.length)for(let a=Math.floor(t/32);a<=Math.floor(i/32);a++)for(let o=Math.floor(e/32);o<=Math.floor(n/32);o++){let l=this.buckets.get(wr(a,o));if(l)for(let c of l)r.add(c)}return[...r].sort((a,o)=>a-o).map(a=>this.ops[a])}carve(t,e,i,n=1){let r=this.ops.length?this._near(t,e):null;if(r)for(let a of r){let o=this.ops[a];if(o[3]<.6*n)continue;let l=t-o[0],c=e-o[2],h=o[3]*o[3]-l*l-c*c;if(h>0){let u=Math.sqrt(h);Math.abs(i-o[1])<u&&(i=o[1]-u)}}return i}solid(t,e,i,n){let r=this.ops.length?this._near(t,i):null;if(r)for(let a of r){let o=this.ops[a],l=t-o[0],c=e-o[1],h=i-o[2],u=Math.sqrt(l*l+c*c+h*h)-o[3];u<n&&u<2&&(n=u)}return n}begin(){this.stroke={chunks:new Map,ops:this.ops.length}}commit(){let t=this.stroke;return this.stroke=null,!t||!t.chunks.size&&t.ops===this.ops.length?!1:(this.history.push(t),this.history.length>24&&this.history.shift(),!0)}undo(){let t=this.history.pop();if(!t)return!1;for(let[e,i]of t.chunks){let[n,r,a]=e.split("|").map(Number);this._put(n,r,a,i),this.dirty.add(e)}return this.ops.length>t.ops&&(this.ops.length=t.ops,this.opsReset=!0,this._index()),this._refresh(),!0}static spacing(t){let e=0;for(;2**(e+1)*6<=t;)e++;return e}stamp(t,e,i,n,r,a,o){let l=s.spacing(r),c=2**l,h=t.m.relief,u=e==="water"?r+2*c:r,f=Math.ceil((i-u)/c),m=Math.floor((i+u)/c),g=Math.ceil((n-u)/c),x=Math.floor((n+u)/c),d=h*2,p=t.floor+5,y=this._layer(gf,l,!0),v=this._layer(Ec,l,!0),S=0,A=M=>{for(let R=g;R<=x;R++)for(let T=f;T<=m;T++){let P=T*c-i,D=R*c-n,L=Math.sqrt(P*P+D*D)/r;L*r<=u&&(S++,M(T,R,L,T*c,R*c))}},b=M=>{for(let R of this.layers[M])if(R.L<l)for(let[T,P]of[...R.map]){let D=Math.floor(T/65536)-32768,L=T%65536-32768,U=R.cell;if(!((D+1)*32*U<i-u||D*32*U>i+u||(L+1)*32*U<n-u||L*32*U>n+u)){for(let O=0;O<1024;O++)if(P[O]!==Lo[M]){let V=D*32+(O&31),B=L*32+(O>>5),j=V*U-i,X=B*U-n;j*j+X*X<=u*u&&this._set(R,V,B,Lo[M])}}}};if(e==="raise"||e==="lower"){let M=Math.min(r*.09,h*.045)*a*(e==="raise"?1:-1);A((R,T,P,D,L)=>{let U=1-P*P,O=t.sample(D,L,c).h0,V=Pt(M*U*U,p-O,Math.max(0,d-O));this._set(y,R,T,y.get(R,T)+V)})}else if(e==="flatten"){if(o.level===void 0){let R=t.sample(i,n,c);o.level=Math.max(R.h0,R.water>R.h0?R.water+.6:-1e9)}let M=[];A((R,T,P,D,L)=>{let U=1-Ht(.55,1,P),O=t.sample(D,L,c).h0;M.push(R,T,(o.level-O)*U*(.2+.5*a),U*.3)});for(let R=0;R<M.length;R+=4)this._set(y,M[R],M[R+1],y.get(M[R],M[R+1])+M[R+2]),this._set(v,M[R],M[R+1],Math.min(1,v.get(M[R],M[R+1])+M[R+3]))}else if(e==="smooth"){let M=m-f+5,R=new Float32Array(M*(x-g+5));for(let T=g-2;T<=x+2;T++)for(let P=f-2;P<=m+2;P++)R[(T-g+2)*M+P-f+2]=t.sample(P*c,T*c,c).h0;A((T,P,D)=>{let L=1-Ht(.5,1,D),U=(P-g+2)*M+T-f+2,O=(R[U-1]+R[U+1]+R[U-M]+R[U+M]+.7*(R[U-2]+R[U+2]+R[U-2*M]+R[U+2*M]))/6.8;this._set(y,T,P,y.get(T,P)+(O-R[U])*L*(.3+.6*a)),this._set(v,T,P,Math.min(1,v.get(T,P)+L*.06))})}else if(e==="water"){let M=1e9,R=1e9,T=(u+1.6*c)/r;for(let O=0;O<32;O++)for(let V of[.5,1.02,(1+T)/2,T]){let B=t.sample(i+Math.cos(O/32*6.2832)*r*V,n+Math.sin(O/32*6.2832)*r*V,c);B.water>B.h0?R=Math.min(R,B.water):V>1&&(M=Math.min(M,B.h0))}M=Math.min(M-.2,R);let P=Math.max(2,.2*r);o.level=o.level===void 0||M<o.level||M-o.level>P?M:o.level;let D=Math.min(1.2+.14*r*(.5+a),h*.25),L=this._layer(Us,l,!0);b(Us);let U=[];A((O,V,B,j,X)=>{if(B<1){let $=t.sample(j,X,c).h0,gt=Math.max(p,o.level-D*(1-B*B));$>gt&&U.push(O,V,gt-$)}});for(let O=0;O<U.length;O+=3)this._set(y,U[O],U[O+1],y.get(U[O],U[O+1])+U[O+2]);A((O,V)=>this._set(L,O,V,o.level))}else if(e==="drain"){let M=[],R=!1;A((T,P,D,L,U)=>{let O=t.sample(L,U,c);O.water>O.h0-.4&&(R=!0,M.push(T,P,(O.water+.9-O.h0)*(D<.75?1:1-Ht(.75,1,D))))});for(let T=0;T<M.length;T+=3)this._set(y,M[T],M[T+1],y.get(M[T],M[T+1])+M[T+2]);if(R&&this.layers[Us].length){b(Us);for(let T of this.layers[Us])T.L===l&&A((P,D,L)=>{L<.9&&T.get(P,D)>br&&this._set(T,P,D,br)})}}else if(e==="biome"){let M=this._layer(Tc,l,!0);b(Tc),A((R,T)=>{M.get(R,T)!==o.biome+1&&this._set(M,R,T,o.biome+1)})}else if(e==="forest"){let M=this._layer(Rc,l,!0);A((R,T,P)=>{let D=(1-Ht(.6,1,P))*(.15+.4*a)*(o.clear?-1:1);this._set(M,R,T,Pt(M.get(R,T)+D,-1,1))})}this._refresh();let _=u+3*c;return{samples:S,x0:i-_,z0:n-_,x1:i+_,z1:n+_}}dig(t,e,i,n){let r=this.ops[this.ops.length-1];return r&&r[3]===Math.fround(n)&&Math.sqrt((r[0]-t)**2+(r[1]-e)**2+(r[2]-i)**2)<n*.3?null:(this.ops.push([t,e,i,n].map(Math.fround)),this._indexOne(this.ops.length-1),this.any=!0,{x0:t-n-2,z0:i-n-2,x1:t+n+2,z1:i+n+2})}_indexOne(t){let[e,,i,n]=this.ops[t],r=n+2;for(let a=Math.floor((e-r)/32);a<=Math.floor((e+r)/32);a++)for(let o=Math.floor((i-r)/32);o<=Math.floor((i+r)/32);o++){let l=wr(a,o),c=this.buckets.get(l);c||this.buckets.set(l,c=[]),c.push(t)}}_index(){this.buckets.clear();for(let t=0;t<this.ops.length;t++)this._indexOne(t)}drain(){let t=[];for(let i of this.dirty){let[n,r,a]=i.split("|").map(Number),o=this._layer(n,r);t.push([n,r,a,o&&o.map.get(a)||null])}this.dirty.clear();let e={chunks:t,reset:this.opsReset,ops:this.opsReset?this.ops:this.ops.slice(this.opsSent)};return this.opsReset=!1,this.opsSent=this.ops.length,e}apply(t){for(let[e,i,n,r]of t.chunks)this._put(e,i,n,r);if(t.reset)this.ops=t.ops.slice(),this._index();else for(let e of t.ops)this.ops.push(e),this._indexOne(this.ops.length-1);this._refresh()}serialize(){let t=[],e=0;for(let o of this.layers)for(let l of o)for(let[c,h]of l.map)t.push([l.kind,l.L,c]),e+=h.byteLength;let i=new TextEncoder().encode(JSON.stringify({v:1,list:t,ops:this.ops.length})),n=new Uint8Array(4+i.length+e+this.ops.length*16),r=new DataView(n.buffer);r.setUint32(0,i.length,!0),n.set(i,4);let a=4+i.length;for(let o of this.layers)for(let l of o)for(let c of l.map.values())n.set(new Uint8Array(c.buffer,c.byteOffset,c.byteLength),a),a+=c.byteLength;for(let o of this.ops)for(let l of o)r.setFloat32(a,l,!0),a+=4;return n}static parse(t){let e=new s,i=t.slice(),n=new DataView(i.buffer),r=n.getUint32(0,!0),a=JSON.parse(new TextDecoder().decode(i.subarray(4,4+r))),o=4+r;for(let[l,c,h]of a.list){if(!Cc[l])throw new Error("unknown layer");let u=new Cc[l](Fs*Fs),f=new Uint8Array(u.buffer);if(o+f.length>i.length)throw new Error("save is cut short");f.set(i.subarray(o,o+f.length)),o+=f.length,e._put(l,c,h,u)}for(let l=0;l<a.ops;l++)e.ops.push([0,4,8,12].map(c=>n.getFloat32(o+c,!0))),o+=16;return e._index(),e._refresh(),e.opsSent=0,e}full(){let t=[];for(let e of this.layers)for(let i of e)for(let[n,r]of i.map)t.push([i.kind,i.L,n,r]);return this.dirty.clear(),this.opsReset=!1,this.opsSent=this.ops.length,{chunks:t,reset:!0,ops:this.ops}}};var Ar=(s,t,e,i,n)=>t+.5*n*(e-s+n*(2*s-5*t+4*e-i+n*(3*(t-e)+i-s))),Os=class{constructor(t,e=new ji){this.m=t,this.edits=e,this.half=t.side/2,this.floor=t.floor;let i=t.seed;this.s1=ci(i,101)|0,this.s2=ci(i,102)|0,this.s3=ci(i,103)|0,this.s4=ci(i,104)|0,this.s5=ci(i,105)|0,this.S={h:0,h0:0,water:oi,bio:0,rug:0,bank:0},this._rivers(),this.caveCache=new Map}_rivers(){let{riv:t,N:e,cell:i}=this.m,n=t.data,r=new Int32Array(e*e+1),a=new Int32Array(t.n*4);for(let f=0;f<t.n;f++){let m=f*8,g=Math.max(n[m+6],n[m+7],.65*i),x=g*1.8+1.2+.4*i,d=Pt(Math.floor((Math.min(n[m],n[m+3])-x+this.half)/i),0,e-1),p=Pt(Math.floor((Math.max(n[m],n[m+3])+x+this.half)/i),0,e-1),y=Pt(Math.floor((Math.min(n[m+1],n[m+4])-x+this.half)/i),0,e-1),v=Pt(Math.floor((Math.max(n[m+1],n[m+4])+x+this.half)/i),0,e-1);a.set([d,p,y,v],f*4);for(let S=y;S<=v;S++)for(let A=d;A<=p;A++)r[S*e+A+1]++}for(let f=0;f<e*e;f++)r[f+1]+=r[f];let o=new Int32Array(r[e*e]),l=r.slice();for(let f=0;f<t.n;f++)for(let m=a[f*4+2];m<=a[f*4+3];m++)for(let g=a[f*4];g<=a[f*4+1];g++)o[l[m*e+g]++]=f;this.rs=r,this.rl=o,this.mips=[];let c=this.m.Q,h=this.m.lev,u=e;for(let f=1;f<9&&u>2;f++){let m=Math.ceil(u/2),g=new Float32Array(m*m),x=new Float32Array(m*m);for(let d=0;d<u;d++)for(let p=0;p<u;p++){let y=c[d*u+p];if(y>0){let v=(d>>1)*m+(p>>1);y>g[v]&&(g[v]=y,x[v]=h[d*u+p])}}this.mips.push({n:m,q:g,l:x}),c=g,h=x,u=m}}_macro(t,e){let{H:i,N:n,cell:r}=this.m,a=Pt((t+this.half)/r,0,n-1.0001),o=Pt((e+this.half)/r,0,n-1.0001),l=Math.floor(a),c=Math.floor(o),h=a-l,u=o-c,f=l>0?l-1:0,m=l+1,g=l+2<n?l+2:n-1,x=(c>0?c-1:0)*n,d=c*n,p=d+n,y=(c+2<n?c+2:n-1)*n;return Ar(Ar(i[x+f],i[x+l],i[x+m],i[x+g],h),Ar(i[d+f],i[d+l],i[d+m],i[d+g],h),Ar(i[p+f],i[p+l],i[p+m],i[p+g],h),Ar(i[y+f],i[y+l],i[y+m],i[y+g],h),u)}_rug(t,e){let{rug:i,N:n,cell:r}=this.m,a=Pt((t+this.half)/r,0,n-1.0001),o=Pt((e+this.half)/r,0,n-1.0001),l=Math.floor(a),c=Math.floor(o),h=a-l,u=o-c,f=c*n+l;return((i[f]*(1-h)+i[f+1]*h)*(1-u)+(i[f+n]*(1-h)+i[f+n+1]*h)*u)/255}sample(t,e,i=1){let n=this.S,r=this.m,a=r.cell,o=r.N,l=this._rug(t,e),c=this._macro(t,e),h=oi,u=0,f=a*2.6,m=0,g=this.edits.any?this.edits.rough(t,e):1,x=Math.max(5,2*i);if(g>.01){let S=0;for(;f>x&&S<7;){let b=Be(this.s1+S*911|0,t/f,e/f);m+=f*(.022*b+l*.15*(.5-Math.abs(b)*1.4)),f*=.5,S++}let A=Ht(0,4,Math.abs(c));c+=m*g*(.15+.85*A)*(c>0?1:.6)}let d=Pt(Math.floor((t+this.half)/a),0,o-1),p=Pt(Math.floor((e+this.half)/a),0,o-1),y=p*o+d,v=r.W;{let S=d<o-1?1:0,A=p<o-1?o:0;h=Math.max(v[y],v[y+S],v[y+A],v[y+S+A])}if(i>a*1.05){let S=0,A=a;for(;A*1.5<i&&S<this.mips.length;)A*=2,S++;let b=S?this.mips[S-1]:{n:o,q:r.Q,l:r.lev},_=Math.min(b.n-1,Math.floor((t+this.half)/A+(S?0:.5))),M=Math.min(b.n-1,Math.floor((e+this.half)/A+(S?0:.5))),R=M*b.n+_;b.q[R]>r.riv.qMin*(1<<2*S)*.55&&b.l[R]<c+.12*i+3&&(h=Math.max(h,b.l[R]),c=Math.min(c,b.l[R]-.4-.05*i),u=1)}else{let S=this.rs[y],A=this.rs[y+1],b=r.riv.data,_=1e9,M=0,R=0;for(let T=S;T<A;T++){let P=this.rl[T]*8,D=b[P],L=b[P+1],U=b[P+3]-D,O=b[P+4]-L,V=Pt(((t-D)*U+(e-L)*O)/(U*U+O*O+1e-6),0,1),B=t-D-U*V,j=e-L-O*V,X=Math.max(b[P+6]+(b[P+7]-b[P+6])*V,.65*i),$=Math.sqrt(B*B+j*j)/X;$<_&&(_=$,M=b[P+2]+(b[P+5]-b[P+2])*V,R=X)}if(_<1e8){let T=_*R,P=R*.8+1.2+.35*a;if(T<R+P){let D=.7+R*.16;if(_<1)c=Math.min(c,M+.12-(D+.12)*(1-_*_));else{let L=Ht(0,1,(T-R)/P);c=Math.max(c,M+.12)*L+(1-L)*(M+.12)}h<M&&c<M+1.5&&(h=M),u=1-Ht(R*.9,R+P*.7,T)}}}if(this.edits.any){c+=this.edits.lift(t,e,i);let S=this.edits.water(t,e);S>oi&&(h=S)}return h<=oi&&c<1.5+i*.2&&(h=0),n.h0=c,this.edits.any&&(c=this.edits.carve(t,e,c,i),c<n.h0&&n.h0>=h&&(h=oi)),c<this.floor&&(c=this.floor),c<0&&h<=oi&&(h=0),n.h=c,n.water=h,n.rug=l,n.bank=u,n.mi=y,n}height(t,e,i=1){return this.sample(t,e,i).h}biome(t,e,i=1){if(this.edits.any){let c=this.edits.biome(t,e);if(c)return c-1}let{N:n,cell:r,B:a}=this.m,o=(t+this.half)/r,l=(e+this.half)/r;if(i<r*2){let c=r*3.2;o+=Be(this.s2,t/c,e/c)*.9+Be(this.s2+5,t/c*3.1,e/c*3.1)*.4,l+=Be(this.s2+9,t/c,e/c)*.9+Be(this.s2+14,t/c*3.1,e/c*3.1)*.4}return a[Pt(Math.round(l),0,n-1)*n+Pt(Math.round(o),0,n-1)]}landBiome(t,e,i=1){let n=this.S,r=n.h0,a=n.water,o=n.mi,l=this.biome(t,e,i);return l!==$t.OCEAN||r<Math.max(0,a)+.6?l:r<3+Be(this.s2,t/40,e/40)*1.5?$t.BEACH:ff(this.m.T[o]/127,this.m.M[o]/127)}_caveNode(t,e,i){let n=t*4,r=e*4,a=i*4,o=Co(this.s3,n/40,r/24,a/40),l=Co(this.s4,n/40,r/24,a/40),c=(.15-Math.sqrt(o*o+l*l))*25,h=(Co(this.s5,n/90,r/42,a/90)-.42)*55;return c>h?c:h}cave(t,e,i){let n=t/4,r=e/4,a=i/4,o=Math.floor(n),l=Math.floor(r),c=Math.floor(a),h=n-o,u=r-l,f=a-c,m=(y,v,S)=>{let A=((o+y+8192)*16384+(c+S+8192))*512+(l+v+256),b=this.caveCache.get(A);return b===void 0&&(this.caveCache.size>2e4&&this.caveCache.clear(),b=this._caveNode(o+y,l+v,c+S),this.caveCache.set(A,b)),b},g=m(0,0,0)*(1-h)+m(1,0,0)*h,x=m(0,1,0)*(1-h)+m(1,1,0)*h,d=m(0,0,1)*(1-h)+m(1,0,1)*h,p=m(0,1,1)*(1-h)+m(1,1,1)*h;return(g*(1-u)+x*u)*(1-f)+(d*(1-u)+p*u)*f}roof(t,e,i){return i.water>i.h0-1.5?9:5-6.5*Ht(.2,.42,Be(this.s5+3,t/75,e/75))}density(t,e,i){let n=this.sample(t,i,1),r=n.h0,a=r-e,o=a;if(a>-2){let c=Math.min(this.cave(t,e,i),a-this.roof(t,i,n),e-this.floor-3);-c<o&&(o=-c)}this.edits.any&&(o=this.edits.solid(t,e,i,o));let l=this.floor-e;return l>o?l:o}pick(t,e,i,n,r,a,o,l,c){let h=this.half,u=0,f=0,m,g=x=>{let d=t+n*x,p=(e+r*x)/l,y=i+a*x;if(d<-h||y<-h||d>h||y>h)return 1;if(c){let S=this.density(d,p,y),A=this.S.water;return Math.min(-S,p-A)}let v=this.sample(d,y,Math.max(1,x*.004));return p-Math.max(v.h,v.water)};for(;u<o;){let x=g(u);if(x<=0){let d=f,p=u;for(let S=0;S<14;S++){let A=(d+p)/2;g(A)<=0?p=A:d=A}let y=t+n*p,v=i+a*p;return Math.abs(y)>h||Math.abs(v)>h?null:{x:y,y:(e+r*p)/l,z:v,t:p}}f=u,m=Math.max(c?.35:.4,x*l*.45,u*.006),c&&(m=Math.min(m,6)),u+=m}return null}};var Ae=32,Lc=32,yf=s=>{let t=0;for(;s>Lc;)s/=2,t++;return t},xf=[222,186,118],Pc=[201,150,92],Ix=[[116,98,88],[98,84,80],[131,112,96],[86,76,78]],Fe={r:0,g:0,b:0,w0:0,w1:0,w2:0};function Mf(s,t,e,i,n,r,a){let o=ai[r],l=s.s2,c=13*Math.max(4,i),h=Be(l+31,t/c,e/c)+.35*Be(l+32,t/c*3.3,e/c*3.3),u=o.tones[h>.2?2:h<-.24?1:0],[f,m,g]=u,x=o.tex[0],d=o.tex[1],p=o.tex[2],y=(b,_,M,R,T)=>{f+=(b[0]-f)*_,m+=(b[1]-m)*_,g+=(b[2]-g)*_,x+=(M-x)*_,d+=(R-d)*_,p+=(T-p)*_},v=a.h/s.m.relief,S=1-n;r===$t.ALPINE&&v>.62&&s.m.T[a.mi]<30&&y(ai[$t.SNOW].tones[0],Ht(.3,.12,S),0,0,0),r!==$t.OCEAN&&y(o.side,Ht(.16,.3,S)*.9,0,1,0);let A=a.h-a.water;a.water>oi&&(A<0?y(xf,.7,0,0,1):a.bank>.35&&A<1.1+.1*i?y(o.side,.75*Ht(1.2+.1*i,.3,A),0,.3,.7):A<.7&&y(xf,.6,0,0,1)),i>6&&o.density>.4&&r!==$t.OCEAN&&(f*=.93,m*=.95,g*=.93),Fe.r=f,Fe.g=m,Fe.b=g,Fe.w0=x,Fe.w1=d,Fe.w2=p}var Sf=(s,t,e,i)=>{let n=t*4;s.col[n]=Pt(Fe.r,0,255),s.col[n+1]=Pt(Fe.g,0,255),s.col[n+2]=Pt(Fe.b,0,255),s.col[n+3]=255,s.nrm[n]=Math.round(e[0]*127),s.nrm[n+1]=Math.round(e[1]*127),s.nrm[n+2]=Math.round(e[2]*127),s.mat[n]=Fe.w0*255,s.mat[n+1]=Fe.w1*255,s.mat[n+2]=Fe.w2*255,s.mat[n+3]=i};function Px(s,t,e,i,n,r){let a=!1,o=!0,l=null;for(let x=0;x<n*n;x++)i[x]>e[x]?(a=!0,l===null?l=i[x]:Math.abs(l-i[x])>.02&&(o=!1)):o=!1;if(!a)return null;let c=o?8:1,h=new Int32Array(n*n).fill(-1),u=[],f=[],m=(x,d)=>{let p=oi;for(let y=-1;y<=1;y++)for(let v=-1;v<=1;v++){let S=x+v,A=d+y;S>=0&&A>=0&&S<n&&A<n&&(p=Math.max(p,i[A*n+S]))}return p},g=(x,d)=>{let p=d*n+x;if(h[p]<0){let y=i[p]>oi?i[p]:m(x,d);h[p]=u.length/4,u.push(x*t,y,d*t,y-e[p])}return h[p]};for(let x=0;x<Ae;x+=c)for(let d=0;d<Ae;d+=c){let p=x*n+d,y=p+c,v=p+c*n,S=v+c;if(!(i[p]>e[p]||i[y]>e[y]||i[v]>e[v]||i[S]>e[S]))continue;let A=g(d,x),b=g(d+c,x),_=g(d,x+c),M=g(d+c,x+c);f.push(A,_,b,b,_,M)}return{pos:Float32Array.from(u),idx:Uint16Array.from(f)}}var _f=s=>{if(s=Math.abs(s),!s)return 12;let t=0;for(;!(s&1)&&t<12;)s>>=1,t++;return t},No=(s,t,e)=>(Pt(s,0,255)&255)*65536+(Pt(t,0,255)&255)*256+(Pt(e,0,255)&255),Lx={[lt.OAK]:[[94,148,52],[74,128,48],[118,164,60]],[lt.BIRCH]:[[150,178,62],[128,164,58],[176,188,74]],[lt.PINE]:[[38,98,66],[30,84,60],[50,112,70]],[lt.SPRUCE]:[[86,128,118],[70,112,108],[196,214,214]],[lt.PALM]:[[96,160,62],[78,142,58]],[lt.ACACIA]:[[132,142,58],[152,152,62]],[lt.KAPOK]:[[34,120,58],[26,102,54],[52,138,62]],[lt.MAPLE]:[[206,74,44],[222,128,40],[178,48,52],[224,172,54]],[lt.DEAD]:[[120,104,92]],[lt.CACTUS]:[[84,140,74],[98,152,78]],[lt.WILLOW]:[[104,128,66],[86,112,62]],[lt.SPIRE]:[[112,62,168],[92,48,148],[140,78,188]],[lt.SHROOM]:[[206,84,120],[228,158,76],[112,170,206]],[lt.CRYSTAL]:[[122,214,224],[198,138,228],[236,190,220]],[lt.REED]:[[148,150,74],[126,138,66]],[lt.FERN]:[[70,142,62],[56,122,60]]};function vf(s,t){let e=0;for(let i of s)e+=i[1];t*=e;for(let i of s)if(t-=i[1],t<=0)return i[0];return s[0][0]}function Nx(s,t,e,i,n,r){let a=Array.from({length:$i},()=>[]),o=s.m.seed,l=s.half,c=0;for(let v=64;v<i;v*=2)c++;r.dense&&c&&c--;let h=(v,S,A,b)=>{let _=1<<S,M=Math.ceil(t/v/_)*_,R=Math.ceil((t+i)/v),T=Math.ceil(e/v/_)*_,P=Math.ceil((e+i)/v);for(let D=T;D<P;D+=_)for(let L=M;L<R;L+=_){let U=Math.min(_f(L),_f(D)),O=v*(1<<U)*.84,V=L*v+(fe(o+A,L,D)-.5)*O,B=D*v+(fe(o+A+1,L,D)-.5)*O;Math.abs(V)>l-.8||Math.abs(B)>l-.8||b(V,B,U,fe(o+A+2,L,D),fe(o+A+3,L,D),fe(o+A+4,L,D))}},u=v=>v.h<v.water+.35||v.bank>.3&&v.h<v.water+1.6,f=(v,S,A)=>{let b=s.sample(v,S,1);if(u(b))return null;let _=b.h,M=s.landBiome(v,S,1),R=Math.max(1,Math.min(4,A*.12)),T=s.height(v+R,S,1)-_,P=s.height(v,S+R,1)-_,D={h:_,bio:M,steep:Math.sqrt(T*T+P*P)/R};if(n>1){if(b=s.sample(v,S,n),u(b))return null;D.h=b.h}return D},m=(v,S,A,b,_,M,R,T,P)=>a[v].push(S,A,b,_,M,R,T,P),g=(v,S,A)=>{let b=Lx[v];if(!b)return v===lt.ROCK?No(A.side[0]*.5+62,A.side[1]*.5+58,A.side[2]*.5+58):No(A.tuft[0]*.92,A.tuft[1]*.92,A.tuft[2]*.92);let _=b[Math.floor(S*7.99)%b.length],M=.92+S*53%1*.16;return No(_[0]*M,_[1]*M,_[2]*M)};h(8,c,500,(v,S,A,b,_,M)=>{let R=f(v,S,8<<A);if(!R||R.steep>.95)return;let T=ai[R.bio],P=Math.max(64,40<<A),D=T.density;if(D<=0||(D*=Ht(-.55,.25,Be(s.s2+77,v/P,S/P)+(D-.35)),D=Pt(D+s.edits.forest(v,S),0,1),b>D||!T.trees.length))return;let L=vf(T.trees,_);m(L,v,R.h-.1,S,.78+.5*M,M*40,A,g(L,M,T),b)}),i<=64&&h(4,i>32?1:0,540,(v,S,A,b,_,M)=>{let R=f(v,S,4<<A);if(!R||R.steep>1.4)return;let T=ai[R.bio],P=Pt(.16+T.density*.35+s.edits.forest(v,S)*.4,0,.7);if(b>P)return;let D=R.steep>.8?lt.ROCK:vf(T.small,_);m(D,v,R.h-.05,S,.7+.6*M,M*40,A-1,g(D,M,T),b)}),r.grass&&i<=32&&h(r.grass,0,580,(v,S,A,b,_,M)=>{let R=f(v,S,1);if(!R||R.steep>.9)return;let T=ai[R.bio],P=Be(s.s2+88,v/9,S/9);if(b>T.grass*(.55+.7*P))return;let D=.8+.35*_;m(lt.GRASS,v,R.h-.04,S,.65+.8*M,M*40,-4,No(T.tuft[0]*D,T.tuft[1]*D,T.tuft[2]*D),b)});let x=new Uint32Array($i+1),d=0;for(let v=0;v<$i;v++)x[v]=d,d+=a[v].length/8;x[$i]=d;let p=new Float32Array(d*8),y=0;for(let v of a)p.set(v,y),y+=v.length;return{props:p,start:x}}function Do(s,t,e,i,n={}){let r=s.m.side,a=r/2**t,o=a/Ae,l=-r/2+e*a,c=-r/2+i*a,h=Ae+1,u=n.vol&&a===Lc&&Ux(s,l,c,n.depth||44,n.enclosed!==!1)||Dx(s,l,c,o);u.water=Px(l,o,u.H,u.W,h),delete u.H,delete u.W;let f=Nx(s,l,c,a,o,n);u.props=f.props,u.start=f.start,u.x0=l,u.z0=c,u.size=a,u.lvl=t,u.ix=e,u.iz=i,u.vol=!!(n.vol&&a===Lc);let m=1e9,g=-1e9;for(let x=1;x<u.pos.length;x+=3){let d=u.pos[x];d<m&&(m=d),d>g&&(g=d)}return u.min=m,u.max=Math.max(g,u.water?0:g),u}function Dx(s,t,e,i){let n=Ae+1,r=n+2,a=new Float32Array(r*r),o=new Float32Array(n*n),l=new Float32Array(n*n),c=n*n+4*n,h={pos:new Float32Array(c*3),nrm:new Int8Array(c*4),col:new Uint8Array(c*4),mat:new Uint8Array(c*4)},u=s.half;for(let v=0;v<r;v++)a[v*r]=s.height(Pt(t-i,-u,u),e+(v-1)*i,i),a[v*r+r-1]=s.height(t+n*i,e+(v-1)*i,i);for(let v=1;v<r-1;v++)a[v]=s.height(t+(v-1)*i,e-i,i),a[(r-1)*r+v]=s.height(t+(v-1)*i,e+n*i,i);let f=[];for(let v=0;v<n;v++)for(let S=0;S<n;S++){let A=s.sample(t+S*i,e+v*i,i),b=v*n+S;l[b]=A.h,o[b]=A.water,a[(v+1)*r+S+1]=A.h,f.push({h:A.h,h0:A.h0,water:A.water,bank:A.bank,mi:A.mi,rug:A.rug})}let m=[0,1,0];for(let v=0;v<n;v++)for(let S=0;S<n;S++){let A=v*n+S,b=(v+1)*r+S+1,_=(a[b+1]-a[b-1])/(2*i),M=(a[b+r]-a[b-r])/(2*i),R=1/Math.sqrt(_*_+M*M+1);m[0]=-_*R,m[1]=R,m[2]=-M*R;let T=t+S*i,P=e+v*i;Object.assign(s.S,f[A]),Mf(s,T,P,i,R,s.landBiome(T,P,i),f[A]),h.pos[A*3]=S*i,h.pos[A*3+1]=l[A],h.pos[A*3+2]=v*i,Sf(h,A,m,255)}let g=new Uint16Array((Ae*Ae+4*Ae)*6),x=0;for(let v=0;v<Ae;v++)for(let S=0;S<Ae;S++){let A=v*n+S,b=A+1,_=A+n,M=_+1;S+v&1?(g[x++]=A,g[x++]=_,g[x++]=b,g[x++]=b,g[x++]=_,g[x++]=M):(g[x++]=A,g[x++]=_,g[x++]=M,g[x++]=A,g[x++]=M,g[x++]=b)}let d=n*n,p=i*1.6+.4,y=(v,S)=>{let A=d;for(let b=0;b<n;b++){let _=v(b);h.pos[d*3]=h.pos[_*3],h.pos[d*3+1]=h.pos[_*3+1]-p,h.pos[d*3+2]=h.pos[_*3+2];for(let M=0;M<4;M++)h.nrm[d*4+M]=h.nrm[_*4+M],h.col[d*4+M]=h.col[_*4+M],h.mat[d*4+M]=h.mat[_*4+M];d++}for(let b=0;b<Ae;b++){let _=v(b),M=v(b+1),R=A+b,T=R+1;S?(g[x++]=_,g[x++]=M,g[x++]=R,g[x++]=M,g[x++]=T,g[x++]=R):(g[x++]=_,g[x++]=R,g[x++]=M,g[x++]=M,g[x++]=R,g[x++]=T)}};y(v=>v,!0),y(v=>Ae*n+v,!1),y(v=>v*n,!1),y(v=>v*n+Ae,!0);for(let v=0;v<n*n;v++)o[v]>l[v]||(l[v]=f[v].h0);return{plain:!0,pos:h.pos,nrm:h.nrm,col:h.col,mat:h.mat,idx:g,hidden:g.length,H:l,W:o,bottom:0}}function Ux(s,t,e,i,n){let a=Ae+1,o=[],l=new Float32Array(a*a),c=new Float32Array(a*a),h=s.edits,u=1e9,f=-1e9,m=h.any?h.opsIn(t-2,e-2,t+34,e+34):[];for(let G=0;G<34;G++)for(let Y=0;Y<34;Y++){let rt=t+Y-1,et=e+G-1,ct=s.sample(rt,et,1);o.push({h0:ct.h0,h:ct.h,water:ct.water,bank:ct.bank,mi:ct.mi,rug:ct.rug,roof:s.roof(rt,et,ct)}),ct.h<u&&(u=ct.h),ct.h0>f&&(f=ct.h0),Y&&G&&(l[(G-1)*a+Y-1]=ct.water>ct.h?ct.h:ct.h0,c[(G-1)*a+Y-1]=ct.water)}for(let G of m)u=Math.min(u,G[1]-G[3]);let g=Math.max(Math.floor(s.floor)-2,Math.floor(u-i)),x=Math.ceil(f)+2,d=x-g+1,p=new Float32Array(1156*d),y=(G,Y,rt)=>(rt*34+G)*d+Y,v=Math.floor((t-1)/4),S=Math.floor((e-1)/4),A=Math.floor(g/4),b=11,_=Math.ceil(d/4)+3,M=new Float32Array(b*b*_);for(let G=0;G<b;G++)for(let Y=0;Y<b;Y++)for(let rt=0;rt<_;rt++)M[(G*b+Y)*_+rt]=s._caveNode(v+Y,A+rt,S+G);for(let G=0;G<34;G++)for(let Y=0;Y<34;Y++){let rt=o[G*34+Y],et=t+Y-1,ct=e+G-1,Ot=et/4-v,bt=ct/4-S,Gt=Math.floor(Ot),It=Math.floor(bt),kt=Ot-Gt,xe=bt-It,jt=(It*b+Gt)*_,Re=jt+_,Kt=jt+b*_,de=Kt+_;for(let ne=0;ne<d;ne++){let oe=g+ne,we=rt.h0-oe,q=we;if(we>-2){let at=oe/4-A,xt=Math.floor(at),Mt=at-xt,it=_t=>M[_t+xt]*(1-Mt)+M[_t+xt+1]*Mt,Lt=Math.min((it(jt)*(1-kt)+it(Re)*kt)*(1-xe)+(it(Kt)*(1-kt)+it(de)*kt)*xe,we-rt.roof,oe-s.floor-3);-Lt<q&&(q=-Lt)}if(m.length&&we>-40)for(let at of m){let xt=et-at[0],Mt=oe-at[1],it=ct-at[2],Lt=Math.sqrt(xt*xt+Mt*Mt+it*it)-at[3];Lt<q&&Lt<2&&(q=Lt)}let I=s.floor-oe;I>q&&(q=I),ne<2&&(q=Math.max(q,1)),q===0&&(q=1e-4),p[y(Y,ne,G)]=q}}let R=new Uint8Array(p.length),T=[];for(let G=0;G<34;G++)for(let Y=0;Y<34;Y++){let rt=y(Y,d-1,G);R[rt]=1,T.push(rt)}for(;T.length;){let G=T.pop(),Y=G%d,rt=(G-Y)/d,et=rt%34,ct=(rt-et)/34,Ot=bt=>{!R[bt]&&p[bt]<0&&(R[bt]=1,T.push(bt))};Y&&Ot(G-1),Y<d-1&&Ot(G+1),et&&Ot(G-d),et<33&&Ot(G+d),ct&&Ot(G-34*d),ct<33&&Ot(G+34*d)}if(!n&&!m.length){let G=!1;for(let Y=0;Y<34&&!G;Y++)for(let rt=0;rt<34&&!G;rt++){let et=o[Y*34+rt].h0;for(let ct=Math.min(d-1,Math.floor(et-.75-g)),Ot=y(rt,0,Y);ct>1;ct--)if(R[Ot+ct]){G=!0;break}}if(!G)return null}let P=(G,Y)=>{let rt=Math.min(32,Math.floor(G+1)),et=Math.min(32,Math.floor(Y+1)),ct=G+1-rt,Ot=Y+1-et,bt=et*34+rt;return(o[bt].h0*(1-ct)+o[bt+1].h0*ct)*(1-Ot)+(o[bt+34].h0*(1-ct)+o[bt+34+1].h0*ct)*Ot},D=new Int32Array(p.length).fill(-1),L=[],U=[],O=[],V=[],B=(G,Y,rt)=>{let et=y(G,Y,rt);if(D[et]>=0)return D[et];let ct=0,Ot=0,bt=0,Gt=0,It=[p[et],p[et+d],p[et+1],p[et+d+1],p[et+34*d],p[et+34*d+d],p[et+34*d+1],p[et+34*d+d+1]];for(let[oe,we,q,I,at,xt,Mt,it]of bf)if(It[oe]>0!=It[we]>0){let Lt=It[oe]/(It[oe]-It[we]);ct+=q+xt*Lt,Ot+=I+Mt*Lt,bt+=at+it*Lt,Gt++}let kt=It[1]+It[3]+It[5]+It[7]-It[0]-It[2]-It[4]-It[6],xe=It[2]+It[3]+It[6]+It[7]-It[0]-It[1]-It[4]-It[5],jt=It[4]+It[5]+It[6]+It[7]-It[0]-It[1]-It[2]-It[3],Re=1/(Math.sqrt(kt*kt+xe*xe+jt*jt)||1),Kt=G-1+ct/Gt,de=g+Y+Ot/Gt,ne=rt-1+bt/Gt;if(G===0||G===Ae||rt===0||rt===Ae){let oe=G===0?0:G===Ae?Ae:Kt,we=rt===0?0:rt===Ae?Ae:ne,q=P(Kt,ne);Math.abs(de-q)<1.5&&(de+=P(oe,we)-q),Kt=oe,ne=we}return D[et]=L.length/3,L.push(Kt,de,ne),U.push(-kt*Re,-xe*Re,-jt*Re),D[et]},j=(G,Y,rt,et,ct,Ot)=>{if(!Ot&&!n)return;let bt=Ot?O:V,Gt=et===0?B(G,Y-1,rt-1):et===1?B(G-1,Y-1,rt):B(G-1,Y,rt-1),It=et===0?B(G,Y,rt-1):et===1?B(G,Y-1,rt):B(G-1,Y,rt),kt=B(G,Y,rt),xe=et===0?B(G,Y-1,rt):et===1?B(G-1,Y,rt):B(G,Y,rt-1);ct?bt.push(Gt,kt,It,Gt,xe,kt):bt.push(Gt,It,kt,Gt,kt,xe)};for(let G=1;G<=Ae;G++)for(let Y=1;Y<=Ae;Y++)for(let rt=1;rt<d-1;rt++){let et=y(Y,rt,G),ct=p[et]>0,Ot=et+d;p[Ot]>0!==ct&&j(Y,rt,G,0,!ct,R[ct?Ot:et]),Ot=et+34*d,p[Ot]>0!==ct&&j(Y,rt,G,1,!ct,R[ct?Ot:et]),Ot=et+1,p[Ot]>0!==ct&&j(Y,rt,G,2,!ct,R[ct?Ot:et])}let X=L.length/3,$={nrm:new Int8Array(X*4),col:new Uint8Array(X*4),mat:new Uint8Array(X*4)},gt=[0,0,0],Tt=new Array(1156);for(let G=0;G<X;G++){let Y=L[G*3],rt=L[G*3+1],et=L[G*3+2],ct=Pt(Math.round(Y+1),0,33),Ot=Pt(Math.round(et+1),0,33),bt=Ot*34+ct,Gt=o[bt];gt[0]=U[G*3],gt[1]=U[G*3+1],gt[2]=U[G*3+2];let It=Gt.h;for(let Kt=-1;Kt<=1;Kt++)for(let de=-1;de<=1;de++){let ne=ct+de,oe=Ot+Kt;ne>=0&&oe>=0&&ne<34&&oe<34&&(It=Math.min(It,o[oe*34+ne].h))}let kt=Gt.h0-rt,xe=rt>=It-1.6?1:1/(1+.3*(It-1.6-rt)),jt=t+ct-1,Re=e+Ot-1;if(Tt[bt]===void 0&&(Object.assign(s.S,Gt),Tt[bt]=s.landBiome(jt,Re,1)),kt<1.7&&gt[1]>.3)Mf(s,jt,Re,1,gt[1],Tt[bt],Gt);else{let Kt=Be(s.s2+60,jt/23,Re/23)*3,de=Ix[Math.floor((rt+Kt)/3.2)&3],ne=.9+.2*fe(ci(s.s2,Math.round(rt)),jt,Re),oe=ai[Tt[bt]].side,we=Ht(7,1,kt)*.8;Fe.r=(de[0]+(oe[0]-de[0])*we)*ne,Fe.g=(de[1]+(oe[1]-de[1])*we)*ne,Fe.b=(de[2]+(oe[2]-de[2])*we)*ne,Fe.w0=0,Fe.w1=1,Fe.w2=0,rt<s.floor+.8&&(Fe.r=Pc[0],Fe.g=Pc[1],Fe.b=Pc[2],Fe.w1=.2)}Sf($,G,gt,Pt(xe*255,26,255))}let Zt=X>65535?Uint32Array:Uint16Array,Q=new Zt(O.length+V.length);return Q.set(O),Q.set(V,O.length),{pos:Float32Array.from(L),nrm:$.nrm,col:$.col,mat:$.mat,idx:Q,hidden:O.length,H:l,W:c,bottom:g}}var bf=[];for(let s=0;s<8;s++)for(let t of[1,2,4])s&t||bf.push([s,s|t,s&1,s>>1&1,s>>2&1,t===1?1:0,t===2?1:0,t===4?1:0]);var We=96,wf=[47,160,214],Af=[28,104,178];function Ef(s,t,e,i,n){let r=new Float32Array(We*We),a=new Uint8Array(We*We*3),o=Uo(e,i);for(let l=0;l<We;l++)for(let c=0;c<We;c++){let h=Math.round(l/(We-1)*(t-1))*t+Math.round(c/(We-1)*(t-1)),u=l*We+c,f=s[h];r[u]=Math.max(0,f)/e*o;let m;if(f<=0){let g=Math.min(1,-f/(i*.18));m=wf.map((x,d)=>x+(Af[d]-x)*g)}else if(n)m=ai[n[h]].tones[0];else{let g=Math.min(1,f/i);m=[176-40*g,138-34*g,96-20*g]}a[u*3]=m[0],a[u*3+1]=m[1],a[u*3+2]=m[2]}return{h:r,c:a,props:new Float32Array(0),start:null}}var Uo=(s,t)=>Math.max(1,.17*s/t);function Tf(s){let{side:t,relief:e}=s.m,i=Uo(t,e),n=new Float32Array(We*We),r=new Uint8Array(We*We*3),a=t/(We-1);for(let c=0;c<We;c++)for(let h=0;h<We;h++){let u=h*a-t/2,f=c*a-t/2,m=s.sample(u,f,a),g=c*We+h,x=m.water>m.h,d=m.h,p=m.water;n[g]=Math.max(-.02,(x?p:d)/t*i);let y;if(x){let v=Math.min(1,(p-d)/(e*.18));y=wf.map((S,A)=>S+(Af[A]-S)*v)}else{let v=s.landBiome(u,f,a);v===$t.OCEAN&&(v=$t.BEACH),y=ai[v].tones[0]}r[g*3]=y[0],r[g*3+1]=y[1],r[g*3+2]=y[2]}let o=Do(s,0,0,0,{dense:!0}),l=o.props.slice();for(let c=0;c<l.length;c+=8)l[c]/=t,l[c+1]=l[c+1]/t*i,l[c+2]/=t;return{h:n,c:r,props:l,start:o.start}}var Nc=s=>{let t=[];for(let e of Object.values(s))e&&e.buffer instanceof ArrayBuffer&&t.push(e.buffer);return t};function Rf(s){let t=null,e=0;return i=>{if(i.t==="gen"){let r=mf(i.params,(a,o,l)=>{let c=Math.round(Math.sqrt(o.length)),h=i.size,u=Ef(o,c,h.side,h.relief,l);s({t:"stage",name:a,preview:u,epoch:i.epoch},Nc(u))});s({t:"macro",macro:r,epoch:i.epoch},[])}else if(i.t==="world"){let n=new ji;n.apply(i.patch),t=new Os(i.macro,n),e=i.epoch}else if(i.t==="patch")t&&t.edits.apply(i.patch);else if(i.t==="preview"){let n=Tf(t);s({t:"preview",preview:n,epoch:e},Nc(n))}else if(i.t==="tile"){if(!t||i.epoch!==e){s({t:"tile",key:i.key,tile:null,epoch:i.epoch},[]);return}let n=Do(t,i.lvl,i.ix,i.iz,i.opt),r=Nc(n);n.water&&r.push(n.water.pos.buffer,n.water.idx.buffer),n.stamp=i.stamp,n.opt=i.opt,s({t:"tile",key:i.key,tile:n,epoch:e},r)}else i.t==="drop"&&(t=null)}}var Cf='(()=>{function xt(h,e,o=0,s=0){let t=(h|0)^2654435769;return t=Math.imul(t^(e|0),2246822507),t^=t>>>13,t=Math.imul(t^(o|0),3266489909),t^=t>>>16,t=Math.imul(t^(s|0),668265263),t^=t>>>15,t=Math.imul(t,374761393),t^=t>>>14,t>>>0}var Et=(h,e,o)=>xt(h,e,o)/4294967296;function ce(h){let e=String(h),o=2166136261;for(let s=0;s<e.length;s++)o^=e.charCodeAt(s),o=Math.imul(o,16777619);return xt(o,e.length,77)}var Jt=class{constructor(e){this.a=xt(e,1),this.b=xt(e,2),this.c=xt(e,3),this.d=1;for(let o=0;o<8;o++)this.next()}next(){let e=(this.a+this.b|0)+this.d|0;return this.d=this.d+1|0,this.a=this.b^this.b>>>9,this.b=this.c+(this.c<<3)|0,this.c=this.c<<21|this.c>>>11,this.c=this.c+e|0,(e>>>0)/4294967296}range(e,o){return e+(o-e)*this.next()}int(e){return Math.floor(this.next()*e)}pick(e){return e[this.int(e.length)]}};var Ft=[1,0,.9238795,.3826834,.7071068,.7071068,.3826834,.9238795,0,1,-.3826834,.9238795,-.7071068,.7071068,-.9238795,.3826834,-1,0,-.9238795,-.3826834,-.7071068,-.7071068,-.3826834,-.9238795,0,-1,.3826834,-.9238795,.7071068,-.7071068,.9238795,-.3826834],St=[1,1,0,-1,1,0,1,-1,0,-1,-1,0,1,0,1,-1,0,1,1,0,-1,-1,0,-1,0,1,1,0,-1,1,0,1,-1,0,-1,-1,1,1,0,0,-1,1,-1,1,0,0,-1,-1];function Ct(h,e,o){let s=Math.imul(e,521288629)^Math.imul(o,1597334677)^h;return s=Math.imul(s^s>>>15,739982445),s=Math.imul(s^s>>>12,695872825),(s^s>>>15)>>>0}function ht(h,e,o){let s=Math.floor(e),t=Math.floor(o),r=e-s,a=o-t,i=r*r*r*(r*(r*6-15)+10),l=a*a*a*(a*(a*6-15)+10),n=(Ct(h,s,t)&15)<<1,c=Ft[n]*r+Ft[n+1]*a;n=(Ct(h,s+1,t)&15)<<1;let M=Ft[n]*(r-1)+Ft[n+1]*a;n=(Ct(h,s,t+1)&15)<<1;let p=Ft[n]*r+Ft[n+1]*(a-1);n=(Ct(h,s+1,t+1)&15)<<1;let v=Ft[n]*(r-1)+Ft[n+1]*(a-1);return(c+(M-c)*i+(p+(v-p)*i-c-(M-c)*i)*l)*1.45}function $t(h,e,o,s){let t=Math.floor(e),r=Math.floor(o),a=Math.floor(s),i=e-t,l=o-r,n=s-a,c=i*i*(3-2*i),M=l*l*(3-2*l),p=n*n*(3-2*n),v=0,k=0;for(let g=0;g<2;g++){let u=Ct(h,a+g,14201),E=n-g,b=(Ct(u,t,r)&15)*3,f=St[b]*i+St[b+1]*l+St[b+2]*E;b=(Ct(u,t+1,r)&15)*3;let y=St[b]*(i-1)+St[b+1]*l+St[b+2]*E;b=(Ct(u,t,r+1)&15)*3;let w=St[b]*i+St[b+1]*(l-1)+St[b+2]*E;b=(Ct(u,t+1,r+1)&15)*3;let S=St[b]*(i-1)+St[b+1]*(l-1)+St[b+2]*E,N=f+(y-f)*c,A=w+(S-w)*c,d=N+(A-N)*M;g?k=d:v=d}return v+(k-v)*p}function Ot(h,e,o,s,t=.5){let r=1,a=0,i=0;for(let l=0;l<s;l++)a+=r*ht(h+Math.imul(l,7919)|0,e,o),i+=r,r*=t,e=e*2+17.3,o=o*2-9.7;return a/i}function ue(h,e,o,s){let t=1,r=0,a=0,i=1;for(let l=0;l<s;l++){let n=1-Math.abs(ht(h+Math.imul(l,6151)|0,e,o))*1.5;n<0&&(n=0),n*=n,r+=t*n*i,a+=t,i=n,t*=.5,e=e*2+5.1,o=o*2+11.9}return r/a}var X=(h,e,o)=>h<e?e:h>o?o:h;var et=(h,e,o)=>{let s=X((o-h)/(e-h),0,1);return s*s*(3-2*s)};var q={OAK:0,BIRCH:1,PINE:2,SPRUCE:3,PALM:4,ACACIA:5,KAPOK:6,MAPLE:7,DEAD:8,CACTUS:9,WILLOW:10,SPIRE:11,SHROOM:12,BUSH:13,ROCK:14,CRYSTAL:15,REED:16,FERN:17,GRASS:18},Yt=19;var oe=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)],Mt=(h,e,o,s,t,r,a,i,l,n={})=>({name:h,tones:e.map(oe),side:oe(o),tex:s,density:t,trees:r,small:a,grass:i,tuft:oe(l),...n}),Nt=[Mt("Ocean",["#c9a86a","#b89a62","#8f9a78"],"#7f6a4c",[0,0,1],0,[],[[q.ROCK,1]],0,"#4f8a5a"),Mt("Beach",["#ecd08c","#e3c27a","#f3dca0"],"#b98f56",[0,0,1],.08,[[q.PALM,1]],[[q.ROCK,.6],[q.BUSH,.4]],.03,"#a8b257"),Mt("Grassland",["#84a83f","#719a3b","#9ab84c"],"#8a6236",[1,0,0],.1,[[q.OAK,.6],[q.BIRCH,.4]],[[q.BUSH,.7],[q.ROCK,.3]],.75,"#8fb648"),Mt("Forest",["#5e9a3a","#4d8a37","#73ab41"],"#7a5634",[1,0,0],.72,[[q.OAK,.55],[q.PINE,.25],[q.BIRCH,.2]],[[q.BUSH,.45],[q.FERN,.45],[q.ROCK,.1]],.6,"#6fae40"),Mt("Autumn grove",["#b08c36","#9d7a30","#c29a3e"],"#7a4f2c",[1,0,0],.66,[[q.MAPLE,.75],[q.BIRCH,.25]],[[q.BUSH,.6],[q.FERN,.3],[q.ROCK,.1]],.5,"#d0a040"),Mt("Jungle",["#2f8a3f","#25773a","#46a046"],"#6a4a2c",[1,0,0],.92,[[q.KAPOK,.5],[q.PALM,.3],[q.OAK,.2]],[[q.FERN,.7],[q.BUSH,.3]],.85,"#3fae4c"),Mt("Savanna",["#c9ac4e","#b99a43","#d9bd5e"],"#9a6a3a",[.8,0,.2],.14,[[q.ACACIA,.85],[q.DEAD,.15]],[[q.BUSH,.6],[q.ROCK,.4]],.7,"#dcc062"),Mt("Desert",["#e6b765","#dca957","#efc87a"],"#c07c42",[0,0,1],.07,[[q.CACTUS,.85],[q.DEAD,.15]],[[q.ROCK,.8],[q.BUSH,.2]],.02,"#b9a452"),Mt("Badlands",["#c96f3c","#b75d33","#dc8a4c"],"#a24a2c",[0,.5,.5],.05,[[q.DEAD,.6],[q.CACTUS,.4]],[[q.ROCK,1]],.05,"#c2954a"),Mt("Swamp",["#5a7038","#4a6034","#6d8240"],"#4c3c28",[1,0,0],.5,[[q.WILLOW,.8],[q.DEAD,.2]],[[q.REED,.7],[q.FERN,.3]],.8,"#7c9444"),Mt("Taiga",["#4c7f55","#3f6f4c","#5f9162"],"#6b523a",[1,0,0],.78,[[q.PINE,.7],[q.SPRUCE,.3]],[[q.BUSH,.4],[q.FERN,.3],[q.ROCK,.3]],.35,"#5c9560"),Mt("Tundra",["#a3a877","#92996d","#b9bc8c"],"#7d6d58",[.7,.3,0],.06,[[q.SPRUCE,.6],[q.DEAD,.4]],[[q.ROCK,.7],[q.BUSH,.3]],.3,"#b4b577"),Mt("Snowfield",["#edf0ee","#dfe7ea","#f8f7f0"],"#8f97a3",[0,0,0],.12,[[q.SPRUCE,.9],[q.CRYSTAL,.1]],[[q.ROCK,1]],0,"#dfe6e6"),Mt("Alpine",["#80675a","#715a50","#927868"],"#5f4b45",[0,1,0],.05,[[q.SPRUCE,.7],[q.PINE,.3]],[[q.ROCK,1]],.06,"#8f9a5a"),Mt("Ashland",["#4a4348","#3d373d","#5a5054"],"#332c31",[0,.7,.3],.1,[[q.DEAD,1]],[[q.ROCK,1]],.02,"#6d5b56"),Mt("Gloam",["#3aa79a","#2f9490","#55bda6"],"#4a3a63",[1,0,0],.5,[[q.SPIRE,.75],[q.SHROOM,.25]],[[q.CRYSTAL,.25],[q.FERN,.75]],.85,"#4fd0b8",{strange:!0}),Mt("Glasswood",["#c78fb4","#b87ca8","#d8a6c4"],"#6d4a78",[.4,0,.6],.4,[[q.CRYSTAL,.5],[q.SHROOM,.5]],[[q.CRYSTAL,.6],[q.BUSH,.4]],.4,"#e6a6cf",{strange:!0})],j={OCEAN:0,BEACH:1,GRASS:2,FOREST:3,AUTUMN:4,JUNGLE:5,SAVANNA:6,DESERT:7,BADLANDS:8,SWAMP:9,TAIGA:10,TUNDRA:11,SNOW:12,ALPINE:13,ASH:14,GLOAM:15,GLASS:16},me=(h,e)=>h<-.5?j.SNOW:h<-.22?e>-.12?j.TAIGA:j.TUNDRA:h<.36?e>.02?j.FOREST:j.GRASS:e<-.2?j.DESERT:e<.18?j.SAVANNA:j.JUNGLE;var Ie=1,gt=-1e4,pe=[{id:"small",name:"Small",side:512,N:192,relief:78,freq:2.1,plates:5,lakes:2,vents:1,note:"A pocket valley. Loads fastest."},{id:"medium",name:"Medium",side:1024,N:256,relief:105,freq:2.5,plates:7,lakes:3,vents:1,note:"A small country."},{id:"large",name:"Large",side:2048,N:320,relief:140,freq:3,plates:9,lakes:5,vents:2,note:"Several regions to rule."},{id:"massive",name:"Massive",side:4096,N:384,relief:185,freq:3.8,plates:12,lakes:7,vents:3,note:"Continents start to show."},{id:"immense",name:"Immense",side:8192,N:448,relief:240,freq:4.6,plates:16,lakes:9,vents:4,note:"Half an hour to walk across."},{id:"titanic",name:"Titanic",side:16384,N:512,relief:310,freq:5.6,plates:21,lakes:12,vents:5,note:"Oceans, ranges and long rivers."},{id:"colossal",name:"Colossal",side:32768,N:640,relief:400,freq:7,plates:28,lakes:16,vents:7,note:"Two hours to walk across. Slowest to form."}],Fe=h=>pe.find(e=>e.id===h)||pe[0],Le=()=>({seed:"cardboard",size:"medium",land:.68,mountains:.5,heat:0,rain:0,strange:.25}),Dt=[1,1,0,-1,-1,-1,0,1],Tt=[0,1,1,1,0,-1,-1,-1],Me=[1,1.4142136,1,1.4142136,1,1.4142136,1,1.4142136];function de(h,e,o,s,t,r){let a=e*e,i=new Uint8Array(a),l=new Float32Array(a+1),n=new Int32Array(a+1),c=0,M=0,p=(u,E)=>{let b=++c;for(;b>1;){let f=b>>1;if(l[f]<=u)break;l[b]=l[f],n[b]=n[f],b=f}l[b]=u,n[b]=E},v=()=>{let u=n[1],E=l[c],b=n[c--],f=1;for(;;){let y=f<<1;if(y>c||(y<c&&l[y+1]<l[y]&&y++,l[y]>=E))break;l[f]=l[y],n[f]=n[y],f=y}return l[f]=E,n[f]=b,u},k=!1,g=0;for(let u=0;u<a;u++)h[u]<h[g]&&(g=u),h[u]<=0&&(k=!0,i[u]=1,o[u]=h[u],s[u]=0,r[u]=u,t[M++]=u);if(!k)i[g]=1,o[g]=h[g],s[g]=h[g],r[g]=g,p(o[g],g);else for(let u=0;u<a;u++)if(h[u]<=0){let E=u%e,b=u/e|0,f=!1;for(let y=0;y<8;y+=2){let w=E+Dt[y],S=b+Tt[y];if(w>=0&&S>=0&&w<e&&S<e&&h[S*e+w]>0){f=!0;break}}f&&p(0,u)}for(;c>0;){let u=v(),E=u%e,b=u/e|0,f=h[u]<=0?0:o[u];(h[u]>0||!k)&&(t[M++]=u);for(let y=0;y<8;y++){let w=E+Dt[y],S=b+Tt[y];if(w<0||S<0||w>=e||S>=e)continue;let N=S*e+w;i[N]||(i[N]=1,o[N]=Math.max(h[N],f+.0015*Me[y]),s[N]=Math.max(h[N],s[u]),p(o[N],N))}}for(let u=0;u<M;u++){let E=t[u];if(r[E]===E&&(h[E]<=0||E===g))continue;let b=E%e,f=E/e|0,y=E,w=0;for(let S=0;S<8;S++){let N=b+Dt[S],A=f+Tt[S];if(N<0||A<0||N>=e||A>=e)continue;let d=A*e+N,O=h[d]<=0?Math.min(0,o[d]):o[d],I=(o[E]-O)/Me[S];I>w&&(w=I,y=d)}r[E]=y}return M}function Ht(h,e,o=1){let s=[];for(let r=0;r<h.length;r+=o)s.push(h[r]);let t=Float32Array.from(s).sort();return t[X(Math.floor(e*(t.length-1)),0,t.length-1)]}function Ue(h,e,o){let s=new Float32Array(h.length);for(let t=0;t<o;t++){for(let r=0;r<e;r++)for(let a=0;a<e;a++){let i=r*e+a;s[i]=(h[r*e+Math.max(0,a-1)]+2*h[i]+h[r*e+Math.min(e-1,a+1)])/4}for(let r=0;r<e;r++)for(let a=0;a<e;a++)h[r*e+a]=(s[Math.max(0,r-1)*e+a]+2*s[r*e+a]+s[Math.min(e-1,r+1)*e+a])/4}}function _e(h,e,o){let s=new Float32Array(h.length);for(let t=0;t<o;t++){s.set(h);for(let r=1;r<e-1;r++)for(let a=1;a<e-1;a++){let i=r*e+a;if(s[i]<=0)continue;let l=(2*(s[i-1]+s[i+1]+s[i-e]+s[i+e])+s[i-e-1]+s[i-e+1]+s[i+e-1]+s[i+e+1])/12;h[i]=Math.max(.05,s[i]+(l-s[i])*.55)}}}function ye(h,e=()=>{}){let o={...Le(),...h},s=Fe(o.size),{N:t,side:r,relief:a,freq:i}=s,l=t*t,n=r/(t-1),c=ce(o.seed),M=new Jt(c^5370206),p=new Float32Array(l),v=new Float32Array(l),k=new Float32Array(l),g=new Float32Array(l),u=[];for(let m=0;m<s.plates;m++){let x,R,_;do x=M.range(-1,1),R=M.range(-1,1),_=x*x+R*R;while(_>1||_<.1);u.push([M.next()*i,M.next()*i,x,R])}let E=.16+o.mountains*.2;for(let m=0;m<t;m++)for(let x=0;x<t;x++){let R=m*t+x,_=x/(t-1)*i,T=m/(t-1)*i,Y=_+.3*Ot(c+11,_*1.3,T*1.3,3),H=T+.3*Ot(c+12,_*1.3,T*1.3,3),Z=null,$=null,ct=1e9,pt=1e9;for(let Rt of u){let Zt=(Rt[0]-Y)*(Rt[0]-Y)+(Rt[1]-H)*(Rt[1]-H);Zt<ct?(pt=ct,$=Z,ct=Zt,Z=Rt):Zt<pt&&(pt=Zt,$=Rt)}let kt=$[0]-Z[0],qt=$[1]-Z[1],_t=Math.sqrt(kt*kt+qt*qt)||1,Vt=(pt-ct)/(2*_t),Bt=((Z[2]-$[2])*kt+(Z[3]-$[3])*qt)/_t,It=Vt/E;v[R]=Math.max(0,Bt+.15)/((1+It*It)*(1+It*It)),k[R]=Ot(c+21,Y*.8,H*.8,5)}let b=Math.max(Ht(v,.985,3),.05);for(let m=0;m<l;m++)v[m]=Math.min(1.15,v[m]/b);for(let m=0;m<l;m++)k[m]+=.4*v[m];let f=Ht(k,1-X(o.land,.1,.92)),y=.001,w=.001;for(let m=0;m<l;m++){let x=k[m]-f;x>y&&(y=x),-x>w&&(w=-x)}let S=.35+.75*o.mountains;for(let m=0;m<t;m++)for(let x=0;x<t;x++){let R=m*t+x,_=x/(t-1)*i,T=m/(t-1)*i,Y=k[R]-f;if(Y>0){let H=Y/y,Z=et(0,.3,H),$=ue(c+31,_*2.6,T*2.6,5);p[R]=a*(.02*et(0,.05,H)+.12*H+.07*Z*(.5+Ot(c+32,_*3,T*3,4))+S*Z*v[R]*(.28+.85*$))}else{let H=-Y/w;p[R]=-a*(.03*et(0,.08,H)+.2*H)-.3}}e("land",p,null);let N=[];for(let m=0,x=0;m<s.vents&&x<400;x++){let R=Math.floor(M.range(.1,.9)*t),_=Math.floor(M.range(.1,.9)*t),T=p[_*t+R];T<a*.03||T>a*.5||(N.push([R,_,t/i*M.range(.16,.24),a*M.range(.4,.62)]),m++)}for(let[m,x,R,_]of N)for(let T=Math.max(0,Math.floor(x-R*1.5));T<Math.min(t,x+R*1.5);T++)for(let Y=Math.max(0,Math.floor(m-R*1.5));Y<Math.min(t,m+R*1.5);Y++){let H=Math.sqrt((Y-m)*(Y-m)+(T-x)*(T-x))/R*(1+.55*Ot(c+35,Y/R*1.6,T/R*1.6,3));if(H>=1)continue;let Z=T*t+Y,$=(1-H)*(1-H)*(.55+.45*(1-H));p[Z]>-a*.02&&(p[Z]=Math.max(p[Z],p[Z]*H+_*(H<.13?.62:$/.71))),g[Z]=Math.max(g[Z],1-H)}let A=new Float32Array(l),d=new Float32Array(l),O=new Int32Array(l),I=new Int32Array(l),F=new Float32Array(l),D=0,G=9,K=.03,z=X(a/r*9,.75,1.5);for(let m=0;m<G;m++){D=de(p,t,A,d,O,I),F.fill(1);for(let x=D-1;x>=0;x--){let R=O[x];I[R]!==R&&(F[I[R]]+=F[R])}for(let x=0;x<D;x++){let R=O[x],_=I[R];if(R===_||p[R]<=0)continue;let T=K*Math.sqrt(F[R]),Y=Math.max(p[_],.02),H=(Math.max(p[R],A[R]-.4)+v[R]*a*.012+T*Y)/(1+T),Z=R%t!==_%t&&Math.abs(R-_)!==1?1.4142136:1,$=Y+z*n*Z*1.1;H>$&&(H=$),p[R]=Math.max(H,.05)}_e(p,t,m===G-1?3:1),m===3&&e("erode",p,null)}for(let m=0,x=0;m<s.lakes&&x<900;x++){let R=Math.floor(M.range(.08,.92)*t),_=Math.floor(M.range(.08,.92)*t),T=_*t+R;if(p[T]<a*.03||p[T]>a*.35||v[T]>.5)continue;let Y=t/i*M.range(.06,.13),H=Math.min(a*.09,3+Y*n*.05);m++;for(let Z=Math.max(0,Math.floor(_-Y));Z<Math.min(t,_+Y);Z++)for(let $=Math.max(0,Math.floor(R-Y));$<Math.min(t,R+Y);$++){let ct=Math.sqrt(($-R)*($-R)+(Z-_)*(Z-_))/Y+.25*ht(c+41,$/Y*1.5,Z/Y*1.5);if(ct>=1)continue;let pt=Z*t+$,kt=1-ct*ct;p[pt]>0&&(p[pt]=Math.max(.3,Math.min(p[pt],p[T]+H)-H*kt*kt*1.6))}}D=de(p,t,A,d,O,I),F.fill(1);let J=new Float32Array(l).fill(gt);for(let m=0;m<l;m++)if(p[m]>0){let x=d[m]-p[m];x>.45?J[m]=d[m]:x>0&&(p[m]=d[m])}let At=m=>J[m]>gt,mt=new Float32Array(l),nt=new Float32Array(l);for(let m=0;m<t;m++){let x=.6;for(let R=0;R<t;R++){let _=m*t+R,T=Math.max(0,p[_]),Y=R?Math.max(0,T-Math.max(0,p[_-1]))/a:0;(p[_]<=0||At(_))&&(x+=(1-x)*6/t);let H=x*(1.4/t+Y*2.2);x=Math.max(0,x-H),nt[_]=x*.6+H*9}}Ue(nt,t,4+(t>>6));let vt=Ht(nt,.5,2),Lt=Math.max(.001,Ht(nt,.9,2)-Ht(nt,.1,2)),se=Et(c,5,5)<.5?1:-1;for(let m=0;m<t;m++)for(let x=0;x<t;x++){let R=m*t+x,_=x/(t-1)*i,T=m/(t-1)*i;nt[R]=X((nt[R]-vt)/Lt*.7+.85*Ot(c+51,_*1.6,T*1.6,4)+o.rain*.9+.05,-1,1),mt[R]=X(o.heat*.9+.12+se*(m/(t-1)-.5)*1.35+.5*Ot(c+52,_*1.2,T*1.2,3)-Math.max(0,p[R])/a*.85,-1,1)}for(let m=0;m<l;m++)F[m]=.35+.65*(nt[m]+1);for(let m=D-1;m>=0;m--){let x=O[m];I[x]!==x&&(F[I[x]]+=F[x])}let Ut=130*Math.sqrt(t/192)*(1-.35*o.rain),C=new Float32Array(l),L=new Float32Array(l),U=m=>.8*Math.sqrt(Math.sqrt(F[m]*n*n))+.8;for(let m=0;m<D;m++){let x=O[m];if(p[x]<=0){C[x]=0;continue}if(At(x)){C[x]=d[x];continue}C[x]=Math.max(p[x]-.35-.05*U(x),C[I[x]]),F[x]>=Ut&&(L[x]=F[x])}let P=new Float32Array(l),B=new Float32Array(l),V=new Int32Array(l).fill(-1);for(let m=0;m<l;m++)if(P[m]=m%t+(Et(c+61,m,0)-.5)*.7,B[m]=(m/t|0)+(Et(c+62,m,0)-.5)*.7,L[m]&&I[m]!==m){let x=I[m];(V[x]<0||F[V[x]]<F[m])&&(V[x]=m)}for(let m=0;m<3;m++)for(let x=0;x<D;x++){let R=O[x];if(!L[R])continue;let _=I[R],T=V[R];T>=0&&(P[R]=.5*P[R]+.25*(P[_]+P[T]),B[R]=.5*B[R]+.25*(B[_]+B[T]))}let Q=[],rt=[],W=[],it=r/2;for(let m=0;m<D;m++){let x=O[m];if(!L[x])continue;let R=I[x];R!==x&&(Q.push(P[x]*n-it,B[x]*n-it,C[x],P[R]*n-it,B[R]*n-it,C[R],U(x)/2,U(R)/2),rt.push(x),W.push(R))}let wt={n:rt.length,data:Float32Array.from(Q),from:Int32Array.from(rt),to:Int32Array.from(W),qMin:Ut},ut=new Uint8Array(l),bt=new Uint8Array(l);for(let m=0;m<t;m++)for(let x=0;x<t;x++){let R=m*t+x,_=p[R],T=x/(t-1)*i,Y=m/(t-1)*i,H=p[m*t+Math.min(t-1,x+1)]-p[m*t+Math.max(0,x-1)],Z=p[Math.min(t-1,m+1)*t+x]-p[Math.max(0,m-1)*t+x],$=Math.sqrt(H*H+Z*Z)/(2*n);bt[R]=X(Math.round((.75*v[R]*et(.12,.5,_/a)+.5*et(.25,.9,$))*255),0,255);let ct,pt=mt[R],kt=nt[R],qt=_/a;if(_<=0)ct=j.OCEAN;else{let _t=!1;if(_<1.4+a*.012)for(let Bt=0;Bt<8&&!_t;Bt++){let It=x+Dt[Bt]*2,Rt=m+Tt[Bt]*2;It>=0&&Rt>=0&&It<t&&Rt<t&&p[Rt*t+It]<=0&&(_t=!0)}let Vt=Ot(c+71,T*1.7,Y*1.7,3);g[R]>.4+.5*Vt?ct=j.ASH:qt>.6+.1*pt||$>.85&&qt>.2?ct=pt<.02&&qt>.42?j.SNOW:j.ALPINE:_t&&pt>-.45?ct=j.BEACH:Vt>.62-.6*o.strange&&o.strange>0?ct=pt>.3?j.GLASS:j.GLOAM:pt<-.5?ct=j.SNOW:pt<-.22?ct=kt>-.12?j.TAIGA:j.TUNDRA:pt<.36?ct=kt>.5&&$<.12&&qt<.16?j.SWAMP:kt>.02?Ot(c+72,T*2.1,Y*2.1,2)>.16&&pt<.24?j.AUTUMN:j.FOREST:j.GRASS:ct=kt<-.2?Ot(c+73,T*2,Y*2,2)>.12?j.BADLANDS:j.DESERT:kt<.18?j.SAVANNA:j.JUNGLE}ut[R]=ct}let ft=ut.slice();for(let m=1;m<t-1;m++)for(let x=1;x<t-1;x++){let R=m*t+x,_=0;for(let T=0;T<8;T++)ft[R+Tt[T]*t+Dt[T]]===ft[R]&&_++;_<2&&ft[R]!==j.OCEAN&&ft[R+1]!==j.OCEAN&&(ut[R]=ft[R+1])}let at=J.slice();for(let m=0;m<2;m++){let x=at.slice();for(let R=0;R<t;R++)for(let _=0;_<t;_++){let T=R*t+_;if(!(x[T]>gt||p[T]<=0))for(let Y=0;Y<8;Y++){let H=_+Dt[Y],Z=R+Tt[Y];if(H<0||Z<0||H>=t||Z>=t)continue;let $=x[Z*t+H];$>gt&&$>at[T]&&(at[T]=$)}}}let lt=new Int8Array(l),tt=new Int8Array(l);for(let m=0;m<l;m++)lt[m]=mt[m]*127,tt[m]=nt[m]*127;let yt={version:Ie,params:o,N:t,side:r,relief:a,cell:n,seed:c,floor:-(24+.3*a),H:p,B:ut,W:at,rug:bt,T:lt,M:tt,riv:wt,Q:L,lev:C};return e("done",p,ut),yt}var Wt=-1e4,Kt=32,ge=0,ne=1,re=2,Pt=3,ie=4,Qt=[0,0,0,Wt,0],ae=[Float32Array,Float32Array,Uint8Array,Float32Array,Float32Array],Xt=(h,e)=>(h+32768)*65536+(e+32768),le=class{constructor(e,o){this.kind=e,this.L=o,this.cell=2**o,this.map=new Map,this.lk=-1,this.lc=null}chunk(e,o){let s=Xt(e,o);return s===this.lk?this.lc:(this.lk=s,this.lc=this.map.get(s)||null)}get(e,o){let s=this.chunk(e>>5,o>>5);return s?s[(o&31)*Kt+(e&31)]:Qt[this.kind]}},Gt=class h{constructor(){this.layers=[[],[],[],[],[]],this.ops=[],this.buckets=new Map,this.any=!1,this.dirty=new Set,this.opsSent=0,this.opsReset=!1,this.history=[],this.stroke=null}_layer(e,o,s){let t=this.layers[e],r=t.find(a=>a.L===o);return!r&&s&&(r=new le(e,o),t.push(r),t.sort((a,i)=>a.L-i.L)),r}_set(e,o,s,t){let r=o>>5,a=s>>5,i=Xt(r,a),l=e.map.get(i);if(this.stroke){let n=`${e.kind}|${e.L}|${i}`;this.stroke.chunks.has(n)||this.stroke.chunks.set(n,l?l.slice():null),this.dirty.add(n)}l||(l=new ae[e.kind](Kt*Kt).fill(Qt[e.kind]),e.map.set(i,l),e.lk=-1),l[(s&31)*Kt+(o&31)]=t,this.any=!0}_put(e,o,s,t){let r=this._layer(e,o,!0);t?r.map.set(s,t):r.map.delete(s),r.lk=-1}_refresh(){for(let e=0;e<5;e++)this.layers[e]=this.layers[e].filter(o=>o.map.size);this.any=this.ops.length>0||this.layers.some(e=>e.length>0)}_sum(e,o,s){let t=0;for(let r of this.layers[e]){let a=o/r.cell,i=s/r.cell,l=Math.floor(a),n=Math.floor(i),c=a-l,M=i-n;t+=(r.get(l,n)*(1-c)+r.get(l+1,n)*c)*(1-M)+(r.get(l,n+1)*(1-c)+r.get(l+1,n+1)*c)*M}return t}lift(e,o){let s=0;for(let t of this.layers[ge]){let r=e/t.cell+.5,a=o/t.cell+.5,i=Math.floor(r),l=Math.floor(a),n=r-i,c=a-l,M=.5*(1-n)*(1-n),p=.5*n*n,v=1-M-p,k=.5*(1-c)*(1-c),g=.5*c*c,u=1-k-g;s+=k*(M*t.get(i-1,l-1)+v*t.get(i,l-1)+p*t.get(i+1,l-1))+u*(M*t.get(i-1,l)+v*t.get(i,l)+p*t.get(i+1,l))+g*(M*t.get(i-1,l+1)+v*t.get(i,l+1)+p*t.get(i+1,l+1))}return s}rough(e,o){return this.layers[ne].length?X(1-this._sum(ne,e,o),0,1):1}forest(e,o){return this.layers[ie].length?X(this._sum(ie,e,o),-1,1):0}water(e,o){for(let s of this.layers[Pt]){let t=Math.floor(e/s.cell),r=Math.floor(o/s.cell),a=Math.max(s.get(t,r),s.get(t+1,r),s.get(t,r+1),s.get(t+1,r+1));if(a>Wt)return a}return Wt}biome(e,o){for(let s of this.layers[re]){let t=s.cell*5,r=Math.round(e/s.cell+ht(901,e/t,o/t)*1.1),a=Math.round(o/s.cell+ht(902,e/t,o/t)*1.1),i=s.get(r,a);if(i)return i}return 0}_near(e,o){return this.buckets.get(Xt(Math.floor(e/32),Math.floor(o/32)))}opsIn(e,o,s,t){let r=new Set;if(this.ops.length)for(let a=Math.floor(e/32);a<=Math.floor(s/32);a++)for(let i=Math.floor(o/32);i<=Math.floor(t/32);i++){let l=this.buckets.get(Xt(a,i));if(l)for(let n of l)r.add(n)}return[...r].sort((a,i)=>a-i).map(a=>this.ops[a])}carve(e,o,s,t=1){let r=this.ops.length?this._near(e,o):null;if(r)for(let a of r){let i=this.ops[a];if(i[3]<.6*t)continue;let l=e-i[0],n=o-i[2],c=i[3]*i[3]-l*l-n*n;if(c>0){let M=Math.sqrt(c);Math.abs(s-i[1])<M&&(s=i[1]-M)}}return s}solid(e,o,s,t){let r=this.ops.length?this._near(e,s):null;if(r)for(let a of r){let i=this.ops[a],l=e-i[0],n=o-i[1],c=s-i[2],M=Math.sqrt(l*l+n*n+c*c)-i[3];M<t&&M<2&&(t=M)}return t}begin(){this.stroke={chunks:new Map,ops:this.ops.length}}commit(){let e=this.stroke;return this.stroke=null,!e||!e.chunks.size&&e.ops===this.ops.length?!1:(this.history.push(e),this.history.length>24&&this.history.shift(),!0)}undo(){let e=this.history.pop();if(!e)return!1;for(let[o,s]of e.chunks){let[t,r,a]=o.split("|").map(Number);this._put(t,r,a,s),this.dirty.add(o)}return this.ops.length>e.ops&&(this.ops.length=e.ops,this.opsReset=!0,this._index()),this._refresh(),!0}static spacing(e){let o=0;for(;2**(o+1)*6<=e;)o++;return o}stamp(e,o,s,t,r,a,i){let l=h.spacing(r),n=2**l,c=e.m.relief,M=o==="water"?r+2*n:r,p=Math.ceil((s-M)/n),v=Math.floor((s+M)/n),k=Math.ceil((t-M)/n),g=Math.floor((t+M)/n),u=c*2,E=e.floor+5,b=this._layer(ge,l,!0),f=this._layer(ne,l,!0),y=0,w=A=>{for(let d=k;d<=g;d++)for(let O=p;O<=v;O++){let I=O*n-s,F=d*n-t,D=Math.sqrt(I*I+F*F)/r;D*r<=M&&(y++,A(O,d,D,O*n,d*n))}},S=A=>{for(let d of this.layers[A])if(d.L<l)for(let[O,I]of[...d.map]){let F=Math.floor(O/65536)-32768,D=O%65536-32768,G=d.cell;if(!((F+1)*32*G<s-M||F*32*G>s+M||(D+1)*32*G<t-M||D*32*G>t+M)){for(let K=0;K<1024;K++)if(I[K]!==Qt[A]){let z=F*32+(K&31),J=D*32+(K>>5),At=z*G-s,mt=J*G-t;At*At+mt*mt<=M*M&&this._set(d,z,J,Qt[A])}}}};if(o==="raise"||o==="lower"){let A=Math.min(r*.09,c*.045)*a*(o==="raise"?1:-1);w((d,O,I,F,D)=>{let G=1-I*I,K=e.sample(F,D,n).h0,z=X(A*G*G,E-K,Math.max(0,u-K));this._set(b,d,O,b.get(d,O)+z)})}else if(o==="flatten"){if(i.level===void 0){let d=e.sample(s,t,n);i.level=Math.max(d.h0,d.water>d.h0?d.water+.6:-1e9)}let A=[];w((d,O,I,F,D)=>{let G=1-et(.55,1,I),K=e.sample(F,D,n).h0;A.push(d,O,(i.level-K)*G*(.2+.5*a),G*.3)});for(let d=0;d<A.length;d+=4)this._set(b,A[d],A[d+1],b.get(A[d],A[d+1])+A[d+2]),this._set(f,A[d],A[d+1],Math.min(1,f.get(A[d],A[d+1])+A[d+3]))}else if(o==="smooth"){let A=v-p+5,d=new Float32Array(A*(g-k+5));for(let O=k-2;O<=g+2;O++)for(let I=p-2;I<=v+2;I++)d[(O-k+2)*A+I-p+2]=e.sample(I*n,O*n,n).h0;w((O,I,F)=>{let D=1-et(.5,1,F),G=(I-k+2)*A+O-p+2,K=(d[G-1]+d[G+1]+d[G-A]+d[G+A]+.7*(d[G-2]+d[G+2]+d[G-2*A]+d[G+2*A]))/6.8;this._set(b,O,I,b.get(O,I)+(K-d[G])*D*(.3+.6*a)),this._set(f,O,I,Math.min(1,f.get(O,I)+D*.06))})}else if(o==="water"){let A=1e9,d=1e9,O=(M+1.6*n)/r;for(let K=0;K<32;K++)for(let z of[.5,1.02,(1+O)/2,O]){let J=e.sample(s+Math.cos(K/32*6.2832)*r*z,t+Math.sin(K/32*6.2832)*r*z,n);J.water>J.h0?d=Math.min(d,J.water):z>1&&(A=Math.min(A,J.h0))}A=Math.min(A-.2,d);let I=Math.max(2,.2*r);i.level=i.level===void 0||A<i.level||A-i.level>I?A:i.level;let F=Math.min(1.2+.14*r*(.5+a),c*.25),D=this._layer(Pt,l,!0);S(Pt);let G=[];w((K,z,J,At,mt)=>{if(J<1){let nt=e.sample(At,mt,n).h0,vt=Math.max(E,i.level-F*(1-J*J));nt>vt&&G.push(K,z,vt-nt)}});for(let K=0;K<G.length;K+=3)this._set(b,G[K],G[K+1],b.get(G[K],G[K+1])+G[K+2]);w((K,z)=>this._set(D,K,z,i.level))}else if(o==="drain"){let A=[],d=!1;w((O,I,F,D,G)=>{let K=e.sample(D,G,n);K.water>K.h0-.4&&(d=!0,A.push(O,I,(K.water+.9-K.h0)*(F<.75?1:1-et(.75,1,F))))});for(let O=0;O<A.length;O+=3)this._set(b,A[O],A[O+1],b.get(A[O],A[O+1])+A[O+2]);if(d&&this.layers[Pt].length){S(Pt);for(let O of this.layers[Pt])O.L===l&&w((I,F,D)=>{D<.9&&O.get(I,F)>Wt&&this._set(O,I,F,Wt)})}}else if(o==="biome"){let A=this._layer(re,l,!0);S(re),w((d,O)=>{A.get(d,O)!==i.biome+1&&this._set(A,d,O,i.biome+1)})}else if(o==="forest"){let A=this._layer(ie,l,!0);w((d,O,I)=>{let F=(1-et(.6,1,I))*(.15+.4*a)*(i.clear?-1:1);this._set(A,d,O,X(A.get(d,O)+F,-1,1))})}this._refresh();let N=M+3*n;return{samples:y,x0:s-N,z0:t-N,x1:s+N,z1:t+N}}dig(e,o,s,t){let r=this.ops[this.ops.length-1];return r&&r[3]===Math.fround(t)&&Math.sqrt((r[0]-e)**2+(r[1]-o)**2+(r[2]-s)**2)<t*.3?null:(this.ops.push([e,o,s,t].map(Math.fround)),this._indexOne(this.ops.length-1),this.any=!0,{x0:e-t-2,z0:s-t-2,x1:e+t+2,z1:s+t+2})}_indexOne(e){let[o,,s,t]=this.ops[e],r=t+2;for(let a=Math.floor((o-r)/32);a<=Math.floor((o+r)/32);a++)for(let i=Math.floor((s-r)/32);i<=Math.floor((s+r)/32);i++){let l=Xt(a,i),n=this.buckets.get(l);n||this.buckets.set(l,n=[]),n.push(e)}}_index(){this.buckets.clear();for(let e=0;e<this.ops.length;e++)this._indexOne(e)}drain(){let e=[];for(let s of this.dirty){let[t,r,a]=s.split("|").map(Number),i=this._layer(t,r);e.push([t,r,a,i&&i.map.get(a)||null])}this.dirty.clear();let o={chunks:e,reset:this.opsReset,ops:this.opsReset?this.ops:this.ops.slice(this.opsSent)};return this.opsReset=!1,this.opsSent=this.ops.length,o}apply(e){for(let[o,s,t,r]of e.chunks)this._put(o,s,t,r);if(e.reset)this.ops=e.ops.slice(),this._index();else for(let o of e.ops)this.ops.push(o),this._indexOne(this.ops.length-1);this._refresh()}serialize(){let e=[],o=0;for(let i of this.layers)for(let l of i)for(let[n,c]of l.map)e.push([l.kind,l.L,n]),o+=c.byteLength;let s=new TextEncoder().encode(JSON.stringify({v:1,list:e,ops:this.ops.length})),t=new Uint8Array(4+s.length+o+this.ops.length*16),r=new DataView(t.buffer);r.setUint32(0,s.length,!0),t.set(s,4);let a=4+s.length;for(let i of this.layers)for(let l of i)for(let n of l.map.values())t.set(new Uint8Array(n.buffer,n.byteOffset,n.byteLength),a),a+=n.byteLength;for(let i of this.ops)for(let l of i)r.setFloat32(a,l,!0),a+=4;return t}static parse(e){let o=new h,s=e.slice(),t=new DataView(s.buffer),r=t.getUint32(0,!0),a=JSON.parse(new TextDecoder().decode(s.subarray(4,4+r))),i=4+r;for(let[l,n,c]of a.list){if(!ae[l])throw new Error("unknown layer");let M=new ae[l](Kt*Kt),p=new Uint8Array(M.buffer);if(i+p.length>s.length)throw new Error("save is cut short");p.set(s.subarray(i,i+p.length)),i+=p.length,o._put(l,n,c,M)}for(let l=0;l<a.ops;l++)o.ops.push([0,4,8,12].map(n=>t.getFloat32(i+n,!0))),i+=16;return o._index(),o._refresh(),o.opsSent=0,o}full(){let e=[];for(let o of this.layers)for(let s of o)for(let[t,r]of s.map)e.push([s.kind,s.L,t,r]);return this.dirty.clear(),this.opsReset=!1,this.opsSent=this.ops.length,{chunks:e,reset:!0,ops:this.ops}}};var jt=(h,e,o,s,t)=>e+.5*t*(o-h+t*(2*h-5*e+4*o-s+t*(3*(e-o)+s-h))),zt=class{constructor(e,o=new Gt){this.m=e,this.edits=o,this.half=e.side/2,this.floor=e.floor;let s=e.seed;this.s1=xt(s,101)|0,this.s2=xt(s,102)|0,this.s3=xt(s,103)|0,this.s4=xt(s,104)|0,this.s5=xt(s,105)|0,this.S={h:0,h0:0,water:gt,bio:0,rug:0,bank:0},this._rivers(),this.caveCache=new Map}_rivers(){let{riv:e,N:o,cell:s}=this.m,t=e.data,r=new Int32Array(o*o+1),a=new Int32Array(e.n*4);for(let p=0;p<e.n;p++){let v=p*8,k=Math.max(t[v+6],t[v+7],.65*s),g=k*1.8+1.2+.4*s,u=X(Math.floor((Math.min(t[v],t[v+3])-g+this.half)/s),0,o-1),E=X(Math.floor((Math.max(t[v],t[v+3])+g+this.half)/s),0,o-1),b=X(Math.floor((Math.min(t[v+1],t[v+4])-g+this.half)/s),0,o-1),f=X(Math.floor((Math.max(t[v+1],t[v+4])+g+this.half)/s),0,o-1);a.set([u,E,b,f],p*4);for(let y=b;y<=f;y++)for(let w=u;w<=E;w++)r[y*o+w+1]++}for(let p=0;p<o*o;p++)r[p+1]+=r[p];let i=new Int32Array(r[o*o]),l=r.slice();for(let p=0;p<e.n;p++)for(let v=a[p*4+2];v<=a[p*4+3];v++)for(let k=a[p*4];k<=a[p*4+1];k++)i[l[v*o+k]++]=p;this.rs=r,this.rl=i,this.mips=[];let n=this.m.Q,c=this.m.lev,M=o;for(let p=1;p<9&&M>2;p++){let v=Math.ceil(M/2),k=new Float32Array(v*v),g=new Float32Array(v*v);for(let u=0;u<M;u++)for(let E=0;E<M;E++){let b=n[u*M+E];if(b>0){let f=(u>>1)*v+(E>>1);b>k[f]&&(k[f]=b,g[f]=c[u*M+E])}}this.mips.push({n:v,q:k,l:g}),n=k,c=g,M=v}}_macro(e,o){let{H:s,N:t,cell:r}=this.m,a=X((e+this.half)/r,0,t-1.0001),i=X((o+this.half)/r,0,t-1.0001),l=Math.floor(a),n=Math.floor(i),c=a-l,M=i-n,p=l>0?l-1:0,v=l+1,k=l+2<t?l+2:t-1,g=(n>0?n-1:0)*t,u=n*t,E=u+t,b=(n+2<t?n+2:t-1)*t;return jt(jt(s[g+p],s[g+l],s[g+v],s[g+k],c),jt(s[u+p],s[u+l],s[u+v],s[u+k],c),jt(s[E+p],s[E+l],s[E+v],s[E+k],c),jt(s[b+p],s[b+l],s[b+v],s[b+k],c),M)}_rug(e,o){let{rug:s,N:t,cell:r}=this.m,a=X((e+this.half)/r,0,t-1.0001),i=X((o+this.half)/r,0,t-1.0001),l=Math.floor(a),n=Math.floor(i),c=a-l,M=i-n,p=n*t+l;return((s[p]*(1-c)+s[p+1]*c)*(1-M)+(s[p+t]*(1-c)+s[p+t+1]*c)*M)/255}sample(e,o,s=1){let t=this.S,r=this.m,a=r.cell,i=r.N,l=this._rug(e,o),n=this._macro(e,o),c=gt,M=0,p=a*2.6,v=0,k=this.edits.any?this.edits.rough(e,o):1,g=Math.max(5,2*s);if(k>.01){let y=0;for(;p>g&&y<7;){let S=ht(this.s1+y*911|0,e/p,o/p);v+=p*(.022*S+l*.15*(.5-Math.abs(S)*1.4)),p*=.5,y++}let w=et(0,4,Math.abs(n));n+=v*k*(.15+.85*w)*(n>0?1:.6)}let u=X(Math.floor((e+this.half)/a),0,i-1),E=X(Math.floor((o+this.half)/a),0,i-1),b=E*i+u,f=r.W;{let y=u<i-1?1:0,w=E<i-1?i:0;c=Math.max(f[b],f[b+y],f[b+w],f[b+y+w])}if(s>a*1.05){let y=0,w=a;for(;w*1.5<s&&y<this.mips.length;)w*=2,y++;let S=y?this.mips[y-1]:{n:i,q:r.Q,l:r.lev},N=Math.min(S.n-1,Math.floor((e+this.half)/w+(y?0:.5))),A=Math.min(S.n-1,Math.floor((o+this.half)/w+(y?0:.5))),d=A*S.n+N;S.q[d]>r.riv.qMin*(1<<2*y)*.55&&S.l[d]<n+.12*s+3&&(c=Math.max(c,S.l[d]),n=Math.min(n,S.l[d]-.4-.05*s),M=1)}else{let y=this.rs[b],w=this.rs[b+1],S=r.riv.data,N=1e9,A=0,d=0;for(let O=y;O<w;O++){let I=this.rl[O]*8,F=S[I],D=S[I+1],G=S[I+3]-F,K=S[I+4]-D,z=X(((e-F)*G+(o-D)*K)/(G*G+K*K+1e-6),0,1),J=e-F-G*z,At=o-D-K*z,mt=Math.max(S[I+6]+(S[I+7]-S[I+6])*z,.65*s),nt=Math.sqrt(J*J+At*At)/mt;nt<N&&(N=nt,A=S[I+2]+(S[I+5]-S[I+2])*z,d=mt)}if(N<1e8){let O=N*d,I=d*.8+1.2+.35*a;if(O<d+I){let F=.7+d*.16;if(N<1)n=Math.min(n,A+.12-(F+.12)*(1-N*N));else{let D=et(0,1,(O-d)/I);n=Math.max(n,A+.12)*D+(1-D)*(A+.12)}c<A&&n<A+1.5&&(c=A),M=1-et(d*.9,d+I*.7,O)}}}if(this.edits.any){n+=this.edits.lift(e,o,s);let y=this.edits.water(e,o);y>gt&&(c=y)}return c<=gt&&n<1.5+s*.2&&(c=0),t.h0=n,this.edits.any&&(n=this.edits.carve(e,o,n,s),n<t.h0&&t.h0>=c&&(c=gt)),n<this.floor&&(n=this.floor),n<0&&c<=gt&&(c=0),t.h=n,t.water=c,t.rug=l,t.bank=M,t.mi=b,t}height(e,o,s=1){return this.sample(e,o,s).h}biome(e,o,s=1){if(this.edits.any){let n=this.edits.biome(e,o);if(n)return n-1}let{N:t,cell:r,B:a}=this.m,i=(e+this.half)/r,l=(o+this.half)/r;if(s<r*2){let n=r*3.2;i+=ht(this.s2,e/n,o/n)*.9+ht(this.s2+5,e/n*3.1,o/n*3.1)*.4,l+=ht(this.s2+9,e/n,o/n)*.9+ht(this.s2+14,e/n*3.1,o/n*3.1)*.4}return a[X(Math.round(l),0,t-1)*t+X(Math.round(i),0,t-1)]}landBiome(e,o,s=1){let t=this.S,r=t.h0,a=t.water,i=t.mi,l=this.biome(e,o,s);return l!==j.OCEAN||r<Math.max(0,a)+.6?l:r<3+ht(this.s2,e/40,o/40)*1.5?j.BEACH:me(this.m.T[i]/127,this.m.M[i]/127)}_caveNode(e,o,s){let t=e*4,r=o*4,a=s*4,i=$t(this.s3,t/40,r/24,a/40),l=$t(this.s4,t/40,r/24,a/40),n=(.15-Math.sqrt(i*i+l*l))*25,c=($t(this.s5,t/90,r/42,a/90)-.42)*55;return n>c?n:c}cave(e,o,s){let t=e/4,r=o/4,a=s/4,i=Math.floor(t),l=Math.floor(r),n=Math.floor(a),c=t-i,M=r-l,p=a-n,v=(b,f,y)=>{let w=((i+b+8192)*16384+(n+y+8192))*512+(l+f+256),S=this.caveCache.get(w);return S===void 0&&(this.caveCache.size>2e4&&this.caveCache.clear(),S=this._caveNode(i+b,l+f,n+y),this.caveCache.set(w,S)),S},k=v(0,0,0)*(1-c)+v(1,0,0)*c,g=v(0,1,0)*(1-c)+v(1,1,0)*c,u=v(0,0,1)*(1-c)+v(1,0,1)*c,E=v(0,1,1)*(1-c)+v(1,1,1)*c;return(k*(1-M)+g*M)*(1-p)+(u*(1-M)+E*M)*p}roof(e,o,s){return s.water>s.h0-1.5?9:5-6.5*et(.2,.42,ht(this.s5+3,e/75,o/75))}density(e,o,s){let t=this.sample(e,s,1),r=t.h0,a=r-o,i=a;if(a>-2){let n=Math.min(this.cave(e,o,s),a-this.roof(e,s,t),o-this.floor-3);-n<i&&(i=-n)}this.edits.any&&(i=this.edits.solid(e,o,s,i));let l=this.floor-o;return l>i?l:i}pick(e,o,s,t,r,a,i,l,n){let c=this.half,M=0,p=0,v,k=g=>{let u=e+t*g,E=(o+r*g)/l,b=s+a*g;if(u<-c||b<-c||u>c||b>c)return 1;if(n){let y=this.density(u,E,b),w=this.S.water;return Math.min(-y,E-w)}let f=this.sample(u,b,Math.max(1,g*.004));return E-Math.max(f.h,f.water)};for(;M<i;){let g=k(M);if(g<=0){let u=p,E=M;for(let y=0;y<14;y++){let w=(u+E)/2;k(w)<=0?E=w:u=w}let b=e+t*E,f=s+a*E;return Math.abs(b)>c||Math.abs(f)>c?null:{x:b,y:(o+r*E)/l,z:f,t:E}}p=M,v=Math.max(n?.35:.4,g*l*.45,M*.006),n&&(v=Math.min(v,6)),M+=v}return null}};var ot=32,Ae=32;var we=[222,186,118],he=[201,150,92],Be=[[116,98,88],[98,84,80],[131,112,96],[86,76,78]],st={r:0,g:0,b:0,w0:0,w1:0,w2:0};function ke(h,e,o,s,t,r,a){let i=Nt[r],l=h.s2,n=13*Math.max(4,s),c=ht(l+31,e/n,o/n)+.35*ht(l+32,e/n*3.3,o/n*3.3),M=i.tones[c>.2?2:c<-.24?1:0],[p,v,k]=M,g=i.tex[0],u=i.tex[1],E=i.tex[2],b=(S,N,A,d,O)=>{p+=(S[0]-p)*N,v+=(S[1]-v)*N,k+=(S[2]-k)*N,g+=(A-g)*N,u+=(d-u)*N,E+=(O-E)*N},f=a.h/h.m.relief,y=1-t;r===j.ALPINE&&f>.62&&h.m.T[a.mi]<30&&b(Nt[j.SNOW].tones[0],et(.3,.12,y),0,0,0),r!==j.OCEAN&&b(i.side,et(.16,.3,y)*.9,0,1,0);let w=a.h-a.water;a.water>gt&&(w<0?b(we,.7,0,0,1):a.bank>.35&&w<1.1+.1*s?b(i.side,.75*et(1.2+.1*s,.3,w),0,.3,.7):w<.7&&b(we,.6,0,0,1)),s>6&&i.density>.4&&r!==j.OCEAN&&(p*=.93,v*=.95,k*=.93),st.r=p,st.g=v,st.b=k,st.w0=g,st.w1=u,st.w2=E}var Se=(h,e,o,s)=>{let t=e*4;h.col[t]=X(st.r,0,255),h.col[t+1]=X(st.g,0,255),h.col[t+2]=X(st.b,0,255),h.col[t+3]=255,h.nrm[t]=Math.round(o[0]*127),h.nrm[t+1]=Math.round(o[1]*127),h.nrm[t+2]=Math.round(o[2]*127),h.mat[t]=st.w0*255,h.mat[t+1]=st.w1*255,h.mat[t+2]=st.w2*255,h.mat[t+3]=s};function De(h,e,o,s,t,r){let a=!1,i=!0,l=null;for(let g=0;g<t*t;g++)s[g]>o[g]?(a=!0,l===null?l=s[g]:Math.abs(l-s[g])>.02&&(i=!1)):i=!1;if(!a)return null;let n=i?8:1,c=new Int32Array(t*t).fill(-1),M=[],p=[],v=(g,u)=>{let E=gt;for(let b=-1;b<=1;b++)for(let f=-1;f<=1;f++){let y=g+f,w=u+b;y>=0&&w>=0&&y<t&&w<t&&(E=Math.max(E,s[w*t+y]))}return E},k=(g,u)=>{let E=u*t+g;if(c[E]<0){let b=s[E]>gt?s[E]:v(g,u);c[E]=M.length/4,M.push(g*e,b,u*e,b-o[E])}return c[E]};for(let g=0;g<ot;g+=n)for(let u=0;u<ot;u+=n){let E=g*t+u,b=E+n,f=E+n*t,y=f+n;if(!(s[E]>o[E]||s[b]>o[b]||s[f]>o[f]||s[y]>o[y]))continue;let w=k(u,g),S=k(u+n,g),N=k(u,g+n),A=k(u+n,g+n);p.push(w,N,S,S,N,A)}return{pos:Float32Array.from(M),idx:Uint16Array.from(p)}}var be=h=>{if(h=Math.abs(h),!h)return 12;let e=0;for(;!(h&1)&&e<12;)h>>=1,e++;return e},te=(h,e,o)=>(X(h,0,255)&255)*65536+(X(e,0,255)&255)*256+(X(o,0,255)&255),Te={[q.OAK]:[[94,148,52],[74,128,48],[118,164,60]],[q.BIRCH]:[[150,178,62],[128,164,58],[176,188,74]],[q.PINE]:[[38,98,66],[30,84,60],[50,112,70]],[q.SPRUCE]:[[86,128,118],[70,112,108],[196,214,214]],[q.PALM]:[[96,160,62],[78,142,58]],[q.ACACIA]:[[132,142,58],[152,152,62]],[q.KAPOK]:[[34,120,58],[26,102,54],[52,138,62]],[q.MAPLE]:[[206,74,44],[222,128,40],[178,48,52],[224,172,54]],[q.DEAD]:[[120,104,92]],[q.CACTUS]:[[84,140,74],[98,152,78]],[q.WILLOW]:[[104,128,66],[86,112,62]],[q.SPIRE]:[[112,62,168],[92,48,148],[140,78,188]],[q.SHROOM]:[[206,84,120],[228,158,76],[112,170,206]],[q.CRYSTAL]:[[122,214,224],[198,138,228],[236,190,220]],[q.REED]:[[148,150,74],[126,138,66]],[q.FERN]:[[70,142,62],[56,122,60]]};function xe(h,e){let o=0;for(let s of h)o+=s[1];e*=o;for(let s of h)if(e-=s[1],e<=0)return s[0];return h[0][0]}function Pe(h,e,o,s,t,r){let a=Array.from({length:Yt},()=>[]),i=h.m.seed,l=h.half,n=0;for(let f=64;f<s;f*=2)n++;r.dense&&n&&n--;let c=(f,y,w,S)=>{let N=1<<y,A=Math.ceil(e/f/N)*N,d=Math.ceil((e+s)/f),O=Math.ceil(o/f/N)*N,I=Math.ceil((o+s)/f);for(let F=O;F<I;F+=N)for(let D=A;D<d;D+=N){let G=Math.min(be(D),be(F)),K=f*(1<<G)*.84,z=D*f+(Et(i+w,D,F)-.5)*K,J=F*f+(Et(i+w+1,D,F)-.5)*K;Math.abs(z)>l-.8||Math.abs(J)>l-.8||S(z,J,G,Et(i+w+2,D,F),Et(i+w+3,D,F),Et(i+w+4,D,F))}},M=f=>f.h<f.water+.35||f.bank>.3&&f.h<f.water+1.6,p=(f,y,w)=>{let S=h.sample(f,y,1);if(M(S))return null;let N=S.h,A=h.landBiome(f,y,1),d=Math.max(1,Math.min(4,w*.12)),O=h.height(f+d,y,1)-N,I=h.height(f,y+d,1)-N,F={h:N,bio:A,steep:Math.sqrt(O*O+I*I)/d};if(t>1){if(S=h.sample(f,y,t),M(S))return null;F.h=S.h}return F},v=(f,y,w,S,N,A,d,O,I)=>a[f].push(y,w,S,N,A,d,O,I),k=(f,y,w)=>{let S=Te[f];if(!S)return f===q.ROCK?te(w.side[0]*.5+62,w.side[1]*.5+58,w.side[2]*.5+58):te(w.tuft[0]*.92,w.tuft[1]*.92,w.tuft[2]*.92);let N=S[Math.floor(y*7.99)%S.length],A=.92+y*53%1*.16;return te(N[0]*A,N[1]*A,N[2]*A)};c(8,n,500,(f,y,w,S,N,A)=>{let d=p(f,y,8<<w);if(!d||d.steep>.95)return;let O=Nt[d.bio],I=Math.max(64,40<<w),F=O.density;if(F<=0||(F*=et(-.55,.25,ht(h.s2+77,f/I,y/I)+(F-.35)),F=X(F+h.edits.forest(f,y),0,1),S>F||!O.trees.length))return;let D=xe(O.trees,N);v(D,f,d.h-.1,y,.78+.5*A,A*40,w,k(D,A,O),S)}),s<=64&&c(4,s>32?1:0,540,(f,y,w,S,N,A)=>{let d=p(f,y,4<<w);if(!d||d.steep>1.4)return;let O=Nt[d.bio],I=X(.16+O.density*.35+h.edits.forest(f,y)*.4,0,.7);if(S>I)return;let F=d.steep>.8?q.ROCK:xe(O.small,N);v(F,f,d.h-.05,y,.7+.6*A,A*40,w-1,k(F,A,O),S)}),r.grass&&s<=32&&c(r.grass,0,580,(f,y,w,S,N,A)=>{let d=p(f,y,1);if(!d||d.steep>.9)return;let O=Nt[d.bio],I=ht(h.s2+88,f/9,y/9);if(S>O.grass*(.55+.7*I))return;let F=.8+.35*N;v(q.GRASS,f,d.h-.04,y,.65+.8*A,A*40,-4,te(O.tuft[0]*F,O.tuft[1]*F,O.tuft[2]*F),S)});let g=new Uint32Array(Yt+1),u=0;for(let f=0;f<Yt;f++)g[f]=u,u+=a[f].length/8;g[Yt]=u;let E=new Float32Array(u*8),b=0;for(let f of a)E.set(f,b),b+=f.length;return{props:E,start:g}}function ee(h,e,o,s,t={}){let r=h.m.side,a=r/2**e,i=a/ot,l=-r/2+o*a,n=-r/2+s*a,c=ot+1,M=t.vol&&a===Ae&&Ge(h,l,n,t.depth||44,t.enclosed!==!1)||Ke(h,l,n,i);M.water=De(l,i,M.H,M.W,c),delete M.H,delete M.W;let p=Pe(h,l,n,a,i,t);M.props=p.props,M.start=p.start,M.x0=l,M.z0=n,M.size=a,M.lvl=e,M.ix=o,M.iz=s,M.vol=!!(t.vol&&a===Ae);let v=1e9,k=-1e9;for(let g=1;g<M.pos.length;g+=3){let u=M.pos[g];u<v&&(v=u),u>k&&(k=u)}return M.min=v,M.max=Math.max(k,M.water?0:k),M}function Ke(h,e,o,s){let t=ot+1,r=t+2,a=new Float32Array(r*r),i=new Float32Array(t*t),l=new Float32Array(t*t),n=t*t+4*t,c={pos:new Float32Array(n*3),nrm:new Int8Array(n*4),col:new Uint8Array(n*4),mat:new Uint8Array(n*4)},M=h.half;for(let f=0;f<r;f++)a[f*r]=h.height(X(e-s,-M,M),o+(f-1)*s,s),a[f*r+r-1]=h.height(e+t*s,o+(f-1)*s,s);for(let f=1;f<r-1;f++)a[f]=h.height(e+(f-1)*s,o-s,s),a[(r-1)*r+f]=h.height(e+(f-1)*s,o+t*s,s);let p=[];for(let f=0;f<t;f++)for(let y=0;y<t;y++){let w=h.sample(e+y*s,o+f*s,s),S=f*t+y;l[S]=w.h,i[S]=w.water,a[(f+1)*r+y+1]=w.h,p.push({h:w.h,h0:w.h0,water:w.water,bank:w.bank,mi:w.mi,rug:w.rug})}let v=[0,1,0];for(let f=0;f<t;f++)for(let y=0;y<t;y++){let w=f*t+y,S=(f+1)*r+y+1,N=(a[S+1]-a[S-1])/(2*s),A=(a[S+r]-a[S-r])/(2*s),d=1/Math.sqrt(N*N+A*A+1);v[0]=-N*d,v[1]=d,v[2]=-A*d;let O=e+y*s,I=o+f*s;Object.assign(h.S,p[w]),ke(h,O,I,s,d,h.landBiome(O,I,s),p[w]),c.pos[w*3]=y*s,c.pos[w*3+1]=l[w],c.pos[w*3+2]=f*s,Se(c,w,v,255)}let k=new Uint16Array((ot*ot+4*ot)*6),g=0;for(let f=0;f<ot;f++)for(let y=0;y<ot;y++){let w=f*t+y,S=w+1,N=w+t,A=N+1;y+f&1?(k[g++]=w,k[g++]=N,k[g++]=S,k[g++]=S,k[g++]=N,k[g++]=A):(k[g++]=w,k[g++]=N,k[g++]=A,k[g++]=w,k[g++]=A,k[g++]=S)}let u=t*t,E=s*1.6+.4,b=(f,y)=>{let w=u;for(let S=0;S<t;S++){let N=f(S);c.pos[u*3]=c.pos[N*3],c.pos[u*3+1]=c.pos[N*3+1]-E,c.pos[u*3+2]=c.pos[N*3+2];for(let A=0;A<4;A++)c.nrm[u*4+A]=c.nrm[N*4+A],c.col[u*4+A]=c.col[N*4+A],c.mat[u*4+A]=c.mat[N*4+A];u++}for(let S=0;S<ot;S++){let N=f(S),A=f(S+1),d=w+S,O=d+1;y?(k[g++]=N,k[g++]=A,k[g++]=d,k[g++]=A,k[g++]=O,k[g++]=d):(k[g++]=N,k[g++]=d,k[g++]=A,k[g++]=A,k[g++]=d,k[g++]=O)}};b(f=>f,!0),b(f=>ot*t+f,!1),b(f=>f*t,!1),b(f=>f*t+ot,!0);for(let f=0;f<t*t;f++)i[f]>l[f]||(l[f]=p[f].h0);return{plain:!0,pos:c.pos,nrm:c.nrm,col:c.col,mat:c.mat,idx:k,hidden:k.length,H:l,W:i,bottom:0}}function Ge(h,e,o,s,t){let a=ot+1,i=[],l=new Float32Array(a*a),n=new Float32Array(a*a),c=h.edits,M=1e9,p=-1e9,v=c.any?c.opsIn(e-2,o-2,e+34,o+34):[];for(let C=0;C<34;C++)for(let L=0;L<34;L++){let U=e+L-1,P=o+C-1,B=h.sample(U,P,1);i.push({h0:B.h0,h:B.h,water:B.water,bank:B.bank,mi:B.mi,rug:B.rug,roof:h.roof(U,P,B)}),B.h<M&&(M=B.h),B.h0>p&&(p=B.h0),L&&C&&(l[(C-1)*a+L-1]=B.water>B.h?B.h:B.h0,n[(C-1)*a+L-1]=B.water)}for(let C of v)M=Math.min(M,C[1]-C[3]);let k=Math.max(Math.floor(h.floor)-2,Math.floor(M-s)),g=Math.ceil(p)+2,u=g-k+1,E=new Float32Array(1156*u),b=(C,L,U)=>(U*34+C)*u+L,f=Math.floor((e-1)/4),y=Math.floor((o-1)/4),w=Math.floor(k/4),S=11,N=Math.ceil(u/4)+3,A=new Float32Array(S*S*N);for(let C=0;C<S;C++)for(let L=0;L<S;L++)for(let U=0;U<N;U++)A[(C*S+L)*N+U]=h._caveNode(f+L,w+U,y+C);for(let C=0;C<34;C++)for(let L=0;L<34;L++){let U=i[C*34+L],P=e+L-1,B=o+C-1,V=P/4-f,Q=B/4-y,rt=Math.floor(V),W=Math.floor(Q),it=V-rt,wt=Q-W,ut=(W*S+rt)*N,bt=ut+N,ft=ut+S*N,at=ft+N;for(let lt=0;lt<u;lt++){let tt=k+lt,yt=U.h0-tt,m=yt;if(yt>-2){let R=tt/4-w,_=Math.floor(R),T=R-_,Y=Z=>A[Z+_]*(1-T)+A[Z+_+1]*T,H=Math.min((Y(ut)*(1-it)+Y(bt)*it)*(1-wt)+(Y(ft)*(1-it)+Y(at)*it)*wt,yt-U.roof,tt-h.floor-3);-H<m&&(m=-H)}if(v.length&&yt>-40)for(let R of v){let _=P-R[0],T=tt-R[1],Y=B-R[2],H=Math.sqrt(_*_+T*T+Y*Y)-R[3];H<m&&H<2&&(m=H)}let x=h.floor-tt;x>m&&(m=x),lt<2&&(m=Math.max(m,1)),m===0&&(m=1e-4),E[b(L,lt,C)]=m}}let d=new Uint8Array(E.length),O=[];for(let C=0;C<34;C++)for(let L=0;L<34;L++){let U=b(L,u-1,C);d[U]=1,O.push(U)}for(;O.length;){let C=O.pop(),L=C%u,U=(C-L)/u,P=U%34,B=(U-P)/34,V=Q=>{!d[Q]&&E[Q]<0&&(d[Q]=1,O.push(Q))};L&&V(C-1),L<u-1&&V(C+1),P&&V(C-u),P<33&&V(C+u),B&&V(C-34*u),B<33&&V(C+34*u)}if(!t&&!v.length){let C=!1;for(let L=0;L<34&&!C;L++)for(let U=0;U<34&&!C;U++){let P=i[L*34+U].h0;for(let B=Math.min(u-1,Math.floor(P-.75-k)),V=b(U,0,L);B>1;B--)if(d[V+B]){C=!0;break}}if(!C)return null}let I=(C,L)=>{let U=Math.min(32,Math.floor(C+1)),P=Math.min(32,Math.floor(L+1)),B=C+1-U,V=L+1-P,Q=P*34+U;return(i[Q].h0*(1-B)+i[Q+1].h0*B)*(1-V)+(i[Q+34].h0*(1-B)+i[Q+34+1].h0*B)*V},F=new Int32Array(E.length).fill(-1),D=[],G=[],K=[],z=[],J=(C,L,U)=>{let P=b(C,L,U);if(F[P]>=0)return F[P];let B=0,V=0,Q=0,rt=0,W=[E[P],E[P+u],E[P+1],E[P+u+1],E[P+34*u],E[P+34*u+u],E[P+34*u+1],E[P+34*u+u+1]];for(let[tt,yt,m,x,R,_,T,Y]of ve)if(W[tt]>0!=W[yt]>0){let H=W[tt]/(W[tt]-W[yt]);B+=m+_*H,V+=x+T*H,Q+=R+Y*H,rt++}let it=W[1]+W[3]+W[5]+W[7]-W[0]-W[2]-W[4]-W[6],wt=W[2]+W[3]+W[6]+W[7]-W[0]-W[1]-W[4]-W[5],ut=W[4]+W[5]+W[6]+W[7]-W[0]-W[1]-W[2]-W[3],bt=1/(Math.sqrt(it*it+wt*wt+ut*ut)||1),ft=C-1+B/rt,at=k+L+V/rt,lt=U-1+Q/rt;if(C===0||C===ot||U===0||U===ot){let tt=C===0?0:C===ot?ot:ft,yt=U===0?0:U===ot?ot:lt,m=I(ft,lt);Math.abs(at-m)<1.5&&(at+=I(tt,yt)-m),ft=tt,lt=yt}return F[P]=D.length/3,D.push(ft,at,lt),G.push(-it*bt,-wt*bt,-ut*bt),F[P]},At=(C,L,U,P,B,V)=>{if(!V&&!t)return;let Q=V?K:z,rt=P===0?J(C,L-1,U-1):P===1?J(C-1,L-1,U):J(C-1,L,U-1),W=P===0?J(C,L,U-1):P===1?J(C,L-1,U):J(C-1,L,U),it=J(C,L,U),wt=P===0?J(C,L-1,U):P===1?J(C-1,L,U):J(C,L,U-1);B?Q.push(rt,it,W,rt,wt,it):Q.push(rt,W,it,rt,it,wt)};for(let C=1;C<=ot;C++)for(let L=1;L<=ot;L++)for(let U=1;U<u-1;U++){let P=b(L,U,C),B=E[P]>0,V=P+u;E[V]>0!==B&&At(L,U,C,0,!B,d[B?V:P]),V=P+34*u,E[V]>0!==B&&At(L,U,C,1,!B,d[B?V:P]),V=P+1,E[V]>0!==B&&At(L,U,C,2,!B,d[B?V:P])}let mt=D.length/3,nt={nrm:new Int8Array(mt*4),col:new Uint8Array(mt*4),mat:new Uint8Array(mt*4)},vt=[0,0,0],Lt=new Array(1156);for(let C=0;C<mt;C++){let L=D[C*3],U=D[C*3+1],P=D[C*3+2],B=X(Math.round(L+1),0,33),V=X(Math.round(P+1),0,33),Q=V*34+B,rt=i[Q];vt[0]=G[C*3],vt[1]=G[C*3+1],vt[2]=G[C*3+2];let W=rt.h;for(let ft=-1;ft<=1;ft++)for(let at=-1;at<=1;at++){let lt=B+at,tt=V+ft;lt>=0&&tt>=0&&lt<34&&tt<34&&(W=Math.min(W,i[tt*34+lt].h))}let it=rt.h0-U,wt=U>=W-1.6?1:1/(1+.3*(W-1.6-U)),ut=e+B-1,bt=o+V-1;if(Lt[Q]===void 0&&(Object.assign(h.S,rt),Lt[Q]=h.landBiome(ut,bt,1)),it<1.7&&vt[1]>.3)ke(h,ut,bt,1,vt[1],Lt[Q],rt);else{let ft=ht(h.s2+60,ut/23,bt/23)*3,at=Be[Math.floor((U+ft)/3.2)&3],lt=.9+.2*Et(xt(h.s2,Math.round(U)),ut,bt),tt=Nt[Lt[Q]].side,yt=et(7,1,it)*.8;st.r=(at[0]+(tt[0]-at[0])*yt)*lt,st.g=(at[1]+(tt[1]-at[1])*yt)*lt,st.b=(at[2]+(tt[2]-at[2])*yt)*lt,st.w0=0,st.w1=1,st.w2=0,U<h.floor+.8&&(st.r=he[0],st.g=he[1],st.b=he[2],st.w1=.2)}Se(nt,C,vt,X(wt*255,26,255))}let se=mt>65535?Uint32Array:Uint16Array,Ut=new se(K.length+z.length);return Ut.set(K),Ut.set(z,K.length),{pos:Float32Array.from(D),nrm:nt.nrm,col:nt.col,mat:nt.mat,idx:Ut,hidden:K.length,H:l,W:n,bottom:k}}var ve=[];for(let h=0;h<8;h++)for(let e of[1,2,4])h&e||ve.push([h,h|e,h&1,h>>1&1,h>>2&1,e===1?1:0,e===2?1:0,e===4?1:0]);var dt=96,Ee=[47,160,214],Oe=[28,104,178];function Re(h,e,o,s,t){let r=new Float32Array(dt*dt),a=new Uint8Array(dt*dt*3),i=Ne(o,s);for(let l=0;l<dt;l++)for(let n=0;n<dt;n++){let c=Math.round(l/(dt-1)*(e-1))*e+Math.round(n/(dt-1)*(e-1)),M=l*dt+n,p=h[c];r[M]=Math.max(0,p)/o*i;let v;if(p<=0){let k=Math.min(1,-p/(s*.18));v=Ee.map((g,u)=>g+(Oe[u]-g)*k)}else if(t)v=Nt[t[c]].tones[0];else{let k=Math.min(1,p/s);v=[176-40*k,138-34*k,96-20*k]}a[M*3]=v[0],a[M*3+1]=v[1],a[M*3+2]=v[2]}return{h:r,c:a,props:new Float32Array(0),start:null}}var Ne=(h,e)=>Math.max(1,.17*h/e);function Ce(h){let{side:e,relief:o}=h.m,s=Ne(e,o),t=new Float32Array(dt*dt),r=new Uint8Array(dt*dt*3),a=e/(dt-1);for(let n=0;n<dt;n++)for(let c=0;c<dt;c++){let M=c*a-e/2,p=n*a-e/2,v=h.sample(M,p,a),k=n*dt+c,g=v.water>v.h,u=v.h,E=v.water;t[k]=Math.max(-.02,(g?E:u)/e*s);let b;if(g){let f=Math.min(1,(E-u)/(o*.18));b=Ee.map((y,w)=>y+(Oe[w]-y)*f)}else{let f=h.landBiome(M,p,a);f===j.OCEAN&&(f=j.BEACH),b=Nt[f].tones[0]}r[k*3]=b[0],r[k*3+1]=b[1],r[k*3+2]=b[2]}let i=ee(h,0,0,0,{dense:!0}),l=i.props.slice();for(let n=0;n<l.length;n+=8)l[n]/=e,l[n+1]=l[n+1]/e*s,l[n+2]/=e;return{h:t,c:r,props:l,start:i.start}}var fe=h=>{let e=[];for(let o of Object.values(h))o&&o.buffer instanceof ArrayBuffer&&e.push(o.buffer);return e};function qe(h){let e=null,o=0;return s=>{if(s.t==="gen"){let r=ye(s.params,(a,i,l)=>{let n=Math.round(Math.sqrt(i.length)),c=s.size,M=Re(i,n,c.side,c.relief,l);h({t:"stage",name:a,preview:M,epoch:s.epoch},fe(M))});h({t:"macro",macro:r,epoch:s.epoch},[])}else if(s.t==="world"){let t=new Gt;t.apply(s.patch),e=new zt(s.macro,t),o=s.epoch}else if(s.t==="patch")e&&e.edits.apply(s.patch);else if(s.t==="preview"){let t=Ce(e);h({t:"preview",preview:t,epoch:o},fe(t))}else if(s.t==="tile"){if(!e||s.epoch!==o){h({t:"tile",key:s.key,tile:null,epoch:s.epoch},[]);return}let t=ee(e,s.lvl,s.ix,s.iz,s.opt),r=fe(t);t.water&&r.push(t.water.pos.buffer,t.water.idx.buffer),t.stamp=s.stamp,t.opt=s.opt,h({t:"tile",key:s.key,tile:t,epoch:o},r)}else s.t==="drop"&&(e=null)}}var Ye=qe((h,e)=>self.postMessage(h,e));self.onmessage=h=>{try{Ye(h.data)}catch(e){self.postMessage({t:"error",message:String(e&&e.stack||e),key:h.data.key,epoch:h.data.epoch})}};})();\n';var Fo=class{constructor(t,e){this.onMessage=e,this.units=[],this.inline=!1;try{let i=URL.createObjectURL(new Blob([Cf],{type:"text/javascript"}));for(let n=0;n<t;n++)this._add(new Worker(i),n)}catch{this._goInline()}}_add(t,e){let i={id:e,w:t,busy:0,send:n=>t.postMessage(n)};t.onmessage=n=>{(n.data.t==="tile"||n.data.t==="error")&&i.busy--,this.onMessage(n.data,i)},t.onerror=n=>{!this.inline&&!i.ok&&(n.preventDefault&&n.preventDefault(),this._goInline())},this.units.push(i)}_goInline(){this.inline=!0;for(let a of this.units)a.w&&a.w.terminate();let t={id:0,busy:0},e=Rf(a=>{a.t==="tile"&&t.busy--,this.onMessage(a,t)}),i=[],n=!1,r=()=>{let a=i.shift();if(!a){n=!1;return}e(a),setTimeout(r,0)};t.send=a=>{i.push(a),n||(n=!0,setTimeout(r,0))},this.units=[t],this.onRestart&&this.onRestart()}all(t){for(let e of this.units)e.send(t)}free(t=2){let e=null;for(let i of this.units)i.busy<t&&(!e||i.busy<e.busy)&&(e=i);return e}};var Fx=(s,t,e)=>`${s}/${t}/${e}`,Ox=(()=>{let s=Ae+1,t=[];for(let e=0;e<Ae;e+=2)for(let i=0;i<Ae;i+=2){let n=e*s+i,r=n+2,a=n+2*s,o=a+2;t.push(n,a,r,r,a,o)}return new ue(new Uint16Array(t),1)})(),Oo=class{constructor(t,e){this.pool=t,this.q=e,this.group=new Oe,this.waterGroup=new Oe,this.propGroup=new Oe,this.castGroup=new Oe,this.nodes=new Map,this.epoch=0,this.frame=0,this.stamp=0,this.world=null,this.draw=[],this.prev=new Set,this.sig=0,this.frustum=new ln,this.box=new Xi,this.m4=new ve,this.fadeG={value:1},this.fadeW={value:1},this.mats={ground:qu(this.fadeG),gdepth:Xu(),water:Yu(this.fadeW),prop:vr(!1),grass:vr(!0),pdepth:Ku()},this.kinds=Io().map((i,n)=>i.map(r=>{if(!r)return null;let a=r.build(new Gn),o={geo:a,cap:0,n:0,data:null,buf:null,tris:r.count/3};return this._grow(o,64),o.mesh=new be(a,n===lt.GRASS?this.mats.grass:this.mats.prop),o.mesh.frustumCulled=!1,o.mesh.visible=!1,o.grass=n===lt.GRASS,this.propGroup.add(o.mesh),o}));for(let i of[this.group,this.waterGroup,this.propGroup,this.castGroup])i.matrixAutoUpdate=!1}_grow(t,e){t.cap=Math.ceil(e*1.5);let i=t.data;t.data=new Float32Array(t.cap*8),i&&t.data.set(i),t.buf&&t.geo.dispose(),t.buf=new Hn(t.data,8,1),t.buf.setUsage(Xn),t.geo.setAttribute("a0",new on(t.buf,4,0)),t.geo.setAttribute("a1",new on(t.buf,4,4))}setWorld(t){this.clear(),this.world=t,this.epoch++,this.leaf=yf(t.m.side),this.pool.all({t:"world",macro:t.m,patch:t.edits.full(),epoch:this.epoch})}resend(){if(this.world){this.epoch++;for(let t of this.nodes.values())t.pending=!1;this.pool.all({t:"world",macro:this.world.m,patch:this.world.edits.full(),epoch:this.epoch})}}clear(){for(let t of this.nodes.values())this._free(t);this.nodes.clear(),this.draw=[],this.prev.clear(),this.sig=0,this.world=null;for(let t of this.kinds)for(let e of t)e&&(e.mesh.visible=!1,e.n=0)}_free(t){t.cast&&t.cast.geometry!==t.mesh.geometry&&t.cast.geometry.dispose(),t.cast&&t.cast.removeFromParent(),t.cast=null;for(let e of[t.mesh,t.water])e&&(e.geometry.dispose(),e.removeFromParent());t.mesh=t.water=null,t.tile=null}node(t,e,i){let n=Fx(t,e,i),r=this.nodes.get(n);if(!r){let a=this.world.m.side/2**t;r={key:n,l:t,x:e,z:i,T:a,x0:e*a-this.world.half,z0:i*a-this.world.half,tile:null,mesh:null,water:null,fade:1,leave:0,used:0,pending:!1,dirty:0,opt:""},this.nodes.set(n,r)}return r}touch(t){let e=this.world,i=e.edits.drain();this.stamp++,this.pool.all({t:"patch",patch:i});for(let n of this.nodes.values()){let r=n.T/Ae*2+1;n.x0-r<t.x1&&n.x0+n.T+r>t.x0&&n.z0-r<t.z1&&n.z0+n.T+r>t.z0&&(n.dirty=this.stamp)}}touchAll(){let t=this.world.half;this.touch({x0:-t,z0:-t,x1:t,z1:t})}receive(t){if(t.epoch!==this.epoch||!this.world)return;let e=this.nodes.get(t.key);if(!e)return;e.pending=!1;let i=t.tile;if(!i)return;let n=!!e.mesh,r=e.fade;this._free(e),e.tile=i,e.stamp=i.stamp,e.dirty<=i.stamp&&(e.dirty=0),e.opt=e.asked;let a=new Le;a.setAttribute("position",new ue(i.pos,3)),a.setAttribute("aN",new ue(i.nrm,4,!0)),a.setAttribute("aC",new ue(i.col,4,!0)),a.setAttribute("aM",new ue(i.mat,4,!0)),a.setIndex(new ue(i.idx,1)),e.mesh=this._mesh(a,this.mats.ground,e,this.fadeG,this.group);let o=a;if(i.plain?(o=new Le,o.setAttribute("position",a.getAttribute("position")),o.setIndex(Ox)):i.hidden<i.idx.length&&(o=new Le,o.setAttribute("position",a.getAttribute("position")),o.setIndex(a.index),o.setDrawRange(0,i.hidden)),e.cast=this._mesh(o,this.mats.gdepth,e,null,this.castGroup),i.plain&&(e.cast.matrix.makeTranslation(e.x0,-.3*e.T/Ae,e.z0),e.cast.matrixWorld.copy(e.cast.matrix)),i.water){let l=new Le;l.setAttribute("aP",new ue(i.water.pos,4)),l.setAttribute("position",new ue(i.water.pos,4)),l.setIndex(new ue(i.water.idx,1)),e.water=this._mesh(l,this.mats.water,e,this.fadeW,this.waterGroup)}e.fade=n?r:0,e.tris=i.idx.length/3+(i.water?i.water.idx.length/3:0),i.pos=i.nrm=i.col=i.mat=i.idx=null,i.water=null,this.sig=-1,this.fresh=!0}_mesh(t,e,i,n,r){let a=new be(t,e);return a.frustumCulled=!1,a.matrixAutoUpdate=!1,a.matrix.makeTranslation(i.x0,0,i.z0),a.matrixWorld.copy(a.matrix),a.matrixWorldAutoUpdate=!1,a.visible=!1,n&&(a.onBeforeRender=()=>{e.uniforms.uFade&&(n.value=i.fade,e.uniformsNeedUpdate=!0)}),r.add(a),a}_dist(t,e,i){let n=t.tile,r=(n?n.min:0)*i,a=(n?n.max:0)*i,o=Math.max(t.x0-e.x,0,e.x-t.x0-t.T),l=Math.max(t.z0-e.z,0,e.z-t.z0-t.T),c=Math.max(r-e.y,0,e.y-a);return Math.sqrt(o*o+c*c+l*l)}_seen(t,e,i){let n=t.tile;return this.box.min.set(t.x0-6*i,(n?n.min:-50)*e-1,t.z0-6*i),this.box.max.set(t.x0+t.T+6*i,(n?n.max:100)*e+11*i,t.z0+t.T+6*i),this.frustum.intersectsBox(this.box)}update(t,e,i,n){if(!this.world)return;this.frame++;let r=t.position,a=Jt.uVex.value,o=Jt.uZoom.value,l=this.q;this.m4.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),this.frustum.setFromProjectionMatrix(this.m4);let c=[],h=[],u=(x,d,p)=>{let y=x.l===this.leaf,v=Math.hypot(x.x0+x.T/2-r.x,x.z0+x.T/2-r.z),S=y&&v<(x.tile&&x.tile.vol?n+24:n),A=S&&(v<l.encl||this.world.edits.opsIn(x.x0,x.z0,x.x0+x.T,x.z0+x.T).length>0),b=y&&l.grass&&o<1.5&&v<l.grassFar+32?l.grass:0,_=`${S?1:0}${A?1:0}${b}`;!(!x.tile||x.dirty||x.opt!==_&&y&&(S!==x.tile.vol||A&&x.opt[1]==="0"||b&&x.opt.slice(2)==="0"))||x.pending||c.push([x,(x.tile?x.dirty?60:3:10)*(p?1:.15)*x.T/(d+x.T*.2),{vol:S,enclosed:A,grass:b,dense:l.dense},_])},f=x=>{x.used=this.frame;let d=this._dist(x,r,a),p=this._seen(x,a,o),y=x.T/Ae*e/Math.max(d,.01);if(u(x,d,p),x.l<this.leaf&&y>(p?l.px:l.px*2.6)){let v=[0,1,2,3].map(A=>this.node(x.l+1,x.x*2+(A&1),x.z*2+(A>>1))),S=!0;for(let A of v)A.used=this.frame,A.mesh||(S=!1,u(A,this._dist(A,r,a),p));if(S){for(let A of v)f(A);return}}x.mesh&&(x.dist=d,x.seen=p,h.push(x))};f(this.node(0,0,0)),c.sort((x,d)=>d[1]-x[1]);for(let[x,,d,p]of c){let y=this.pool.free(l.queue);if(!y)break;y.busy++,x.pending=!0,x.asked=p,y.send({t:"tile",key:x.key,lvl:x.l,ix:x.x,iz:x.z,opt:d,stamp:this.stamp,epoch:this.epoch})}this.waiting=c.length;let m=new Set(h);for(let x of this.prev)!m.has(x)&&x.mesh&&!(x.leave>0)&&(x.leave=.26);for(let x of h)!this.prev.has(x)&&x.leave<=0&&(x.fade=Math.min(x.fade,this.prev.size?0:1));this.prev=m;let g=[];for(let x of h)x.fade=Math.min(1,x.fade+i*4.5),x.leave=0,g.push(x);for(let x of this.nodes.values())x.leave>0&&x.mesh&&(x.leave-=i,x.leave>0&&(x.fade=1,x.used=this.frame,g.push(x)));for(let x of this.group.children)x.visible=!1;for(let x of this.waterGroup.children)x.visible=!1;for(let x of g){let d=this._seen(x,a,o);x.mesh.visible=d,x.water&&(x.water.visible=d)}if(this.draw=h,this._props(h,o),this.nodes.size>l.keep&&this.frame%20===0){let x=[...this.nodes.values()].filter(d=>d.used<this.frame-30&&!d.pending).sort((d,p)=>d.used-p.used);for(let d of x.slice(0,this.nodes.size-l.keep))this._free(d),this.nodes.delete(d.key)}}_props(t,e){let i=[],n=7;for(let r of t)if(r.seen&&r.tile.start[$i]){let a=r.dist/e<this.q.treeNear?0:1;i.push([r,a]),n=Math.imul(n,31)+r.l*7+r.x*131+r.z*1777+a+r.stamp*17|0}if(n!==this.sig){this.sig=n;for(let r=0;r<$i;r++)for(let a=0;a<2;a++){let o=this.kinds[r][a];if(!o)continue;let l=0;for(let[h,u]of i)u===a&&(l+=h.tile.start[r+1]-h.tile.start[r]);l>o.cap&&this._grow(o,l);let c=0;for(let[h,u]of i)if(u===a){let f=h.tile.start[r],m=h.tile.start[r+1];m>f&&(o.data.set(h.tile.props.subarray(f*8,m*8),c*8),c+=m-f)}o.n=c,o.geo.instanceCount=c,o.mesh.visible=c>0,c&&(o.buf.clearUpdateRanges(),o.buf.addUpdateRange(0,c*8),o.buf.needsUpdate=!0)}}}shadowPass(t,e,i,n){for(let a of this.castGroup.children)a.visible=!1;let r=n*1.25;for(let a of this.draw)a.cast.visible=a.x0<i.x+r&&a.x0+a.T>i.x-r&&a.z0<i.z+r&&a.z0+a.T>i.z-r;t.render(this.castGroup,e);for(let a of this.kinds)for(let o of a)o&&(o.vis=o.mesh.visible,o.grass&&(o.mesh.visible=!1),o.mesh.material=this.mats.pdepth);t.render(this.propGroup,e);for(let a of this.kinds)for(let o of a)o&&(o.mesh.visible=o.vis,o.mesh.material=o.grass?this.mats.grass:this.mats.prop)}render(t,e){t.render(this.group,e),t.render(this.propGroup,e),t.render(this.waterGroup,e)}get ready(){return!!(this.world&&this.waiting===0&&this.draw.length)}};var Go=-.42,Uc=.085,Bx=.05,Qn=3.1,If=.68,Te=.5,$n=.011,kx=.47,Bo=Math.SQRT1_2,Pf=[206,158,100],Dc=[186,134,84],ko=[232,194,138],jn=[[-1,-1],[1,-1],[1,1],[-1,1]],zo=class{constructor(t){this.group=new Oe,this.mat=An(t),this.shell=new be(new Le,this.mat),this.shell.frustumCulled=!1,this.group.add(this.shell),this.open=0,this.yaw=0,this.key="",this.cord=null,this.bulbU={uCol:{value:new z},uOn:{value:0}};let e=new xi;Lf(e,[[0,-.072],[.03,-.066],[.052,-.048],[.064,-.02],[.064,.006],[.054,.032],[.038,.056],[.03,.08]],14,[255,255,255]),this.glass=new be(e.build(),Qu(this.bulbU)),this.glass.frustumCulled=!1;let i=new xi;Lf(i,[[.03,.078],[.036,.08],[.036,.118],[.03,.134],[.012,.146],[.007,.16]],10,[34,34,38]),i.box(-.004,.15,-.004,.004,1,.004,[26,26,30]),this.cordAt=i.p.length-108,this.cap=new be(i.build(),this.mat),this.cap.frustumCulled=!1,this.lamp=new Oe,this.lamp.add(this.glass,this.cap),this.group.add(this.lamp),this.glowU={uCol:{value:new z},uSize:{value:.5}};let n=new Le;n.setAttribute("position",new ue(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,-1,0,1,1,0,-1,1,0]),3)),this.glow=new be(n,$u(this.glowU)),this.glow.frustumCulled=!1,this.lamp.add(this.glow),this.coneU={uCol:{value:new z}},this.cone=new be(zx(),ju(this.coneU)),this.cone.frustumCulled=!1,this.group.add(this.cone),this.bulbPos=new z(0,If,0),this.shape(0,0,1e-4)}shape(t,e,i=1){let n=`${t.toFixed(3)},${e.toFixed(2)},${i.toFixed(2)}`;if(n===this.key)return;this.key=n;let r=new xi,a=Math.sin(e),o=Math.cos(e),l=jn.map(([h,u])=>Uc-(h*a+u*o)*Bx*i*Math.min(1,t*3)),c=Go;for(let h=0;h<4;h++){let u=(h+1)%4,f=jn[h],m=jn[u],g=(Y,rt,et)=>[Y[0]*rt,et,Y[1]*rt],x=Te+$n,d=h%2?.9:1,p=Pf.map(Y=>Y*d),y=Dc.map(Y=>Y*d),v=Dc.map(Y=>Y*d*.62);r.quad(g(f,x,c),g(f,x,l[h]),g(m,x,l[u]),g(m,x,c),p,1);let S=.6;r.quad(g(f,Te,l[h]),g(f,Te,Ue(c,l[h],S)),g(m,Te,Ue(c,l[u],S)),g(m,Te,l[u]),y,1),r.quad(g(f,Te,Ue(c,l[h],S)),g(f,Te,c),g(m,Te,c),g(m,Te,Ue(c,l[u],S)),v,1),r.quad(g(f,Te,l[h]),g(m,Te,l[u]),g(m,x,l[u]),g(f,x,l[h]),ko,1);let A=h%2,b=Math.min(1,Math.max(0,t*1.7-(A?0:.55))),_=b*b*(3-2*b),M=Ue(Math.PI*.997-(A?.004:0),-.13,_),R=(f[0]+m[0])/2,T=(f[1]+m[1])/2,P=Math.cos(M),D=Math.sin(M),L=kx+(A?.03:.028),U=[-D*R,P,-D*T],O=Ue(.004,.07,_),V=[g(f,x,l[h]),g(m,x,l[u])],B=[m[0]-f[0],m[1]-f[1]].map(Y=>Y/2),j=V.map((Y,rt)=>[Y[0]+R*P*L+B[0]*O*(rt?-1:1),Y[1]+D*L,Y[2]+T*P*L+B[1]*O*(rt?-1:1)]),X=$n*.8,$=Y=>[Y[0]+U[0]*X,Y[1]+U[1]*X,Y[2]+U[2]*X],gt=Pf.map(Y=>Math.min(255,Y*1.08)),Tt=$(V[0]),Zt=$(V[1]),Q=$(j[1]),G=$(j[0]);r.quad(Tt,G,Q,Zt,gt,1),r.quad(V[0],V[1],j[1],j[0],p,1),r.quad(j[0],j[1],Q,G,ko,1),r.quad(V[0],j[0],G,Tt,ko,1),r.quad(j[1],V[1],Zt,Q,ko,1)}if(r.quad([-Te,c+.004,-Te],[-Te,c+.004,Te],[Te,c+.004,Te],[Te,c+.004,-Te],Dc.map(h=>h*.55),1),t<.02){let h=Uc+$n*1.9;r.box(-.052,h,-Te-$n*1.4,.052,h+.002,Te+$n*1.4,[226,200,150],.7),r.box(-.052,h-.12,Te+$n,.052,h+.002,Te+$n*1.5,[226,200,150],.7)}this.shell.geometry.dispose(),r.build(this.shell.geometry=new Le)}light(t,e=1,i=1){let[n,r]=t.dir,a=Qn,o=If,l=n*o*1.25,c=Math.max(.34,r*o+.02);this.bulbPos.set(l*Bo,c,-l*Bo),this.lamp.position.copy(this.bulbPos);let h=Math.hypot(l,a-c),u=Math.atan2(l,a-c);this.lamp.rotation.set(0,Math.PI/4,u),this.cap.scale.set(1,1,1);let f=this.cap.geometry.getAttribute("position"),m=h;if(Math.abs((this.cord||0)-m)>.001){this.cord=m;for(let x=this.cordAt/3;x<f.count;x++)f.getY(x)>.5&&f.setY(x,m);f.needsUpdate=!0}this.bulbU.uCol.value.set(...t.glass),this.bulbU.uOn.value=Math.max(t.on,t.ember*.8),this.glowU.uCol.value.set(...t.glow).multiplyScalar(i),this.glowU.uSize.value=.62,this.glow.visible=t.ember>.01&&i>.01,this.coneU.uCol.value.set(...t.glow).multiplyScalar(e*.9),this.cone.visible=e>.02&&t.on>.02;let g=this.cone.geometry.getAttribute("position");for(let x=0;x<4;x++){let d=(x+1)%4,p=x*3;g.setXYZ(p,l*Bo,c,-l*Bo),g.setXYZ(p+1,jn[x][0]*Te,0,jn[x][1]*Te),g.setXYZ(p+2,jn[d][0]*Te,0,jn[d][1]*Te)}g.needsUpdate=!0}};function zx(){let s=new Le;return s.setAttribute("position",new ue(new Float32Array(36),3).setUsage(Xn)),s}function Lf(s,t,e,i){for(let n=0;n<e;n++)for(let r=0;r<t.length-1;r++){let a=(c,h)=>{let u=h/e*Math.PI*2;return[Math.cos(u)*t[c][0],t[c][1],Math.sin(u)*t[c][0]]},o=(c,h)=>{let u=h/e*Math.PI*2,f=t[Math.max(0,c-1)],m=t[Math.min(t.length-1,c+1)],g=m[0]-f[0],x=m[1]-f[1],d=Math.hypot(g,x)||1;return[Math.cos(u)*x/d,-g/d,Math.sin(u)*x/d]},l=[[r,n],[r+1,n],[r+1,n+1],[r,n],[r+1,n+1],[r,n+1]];for(let[c,h]of l){let u=a(c,h),f=o(c,h);s.p.push(...u),s.n.push(f[0]*127,f[1]*127,f[2]*127,0),s.c.push(...i,0)}}}var Gx=2.35,Fc=s=>(s-1)*Gx,Nf=()=>({uLamp:{value:[0,1,2].map(()=>new Me)},uLampCol:{value:[0,1,2].map(()=>new z)},uMoon:{value:new z(.085,.12,.215)},uUnit:{value:1},uRoomFog:{value:0}});function Df(s){let t=new xi,e=Go,i=(o,l=1)=>[128,88,56].map(c=>c*l*(.86+.24*fe(5,o,1)));for(let o=0;o<7;o++)t.box(-4.6,e-.14,-1.45+o*.44,4.6,e-o%2*.004,-1.45+o*.44+.43,i(o));t.box(-4.65,e-.4,1.5,4.65,e-.13,1.6,i(20,.8));for(let o of[-4.2,4.2])for(let l of[-1.2,1.35])t.box(o-.13,e-2.6,l-.13,o+.13,e-.14,l+.13,i(o*3+l,.7));let n=-3.4;for(let o=0;o<15;o++)for(let l=-9;l<9;l++){let c=l*1.05+o%2*.52,h=e-2.6+o*.42;if(c>-5.6&&c<-2.4&&h>1&&h<2.75)continue;let u=.8+.35*fe(6,o,l);t.box(c,h,n-.2,c+1.02,h+.39,n+.03*fe(7,o,l),[70*u,66*u,74*u])}t.box(-14,e-2.6,n-.25,14,Qn+.6,n-.12,[40,38,44]),t.box(-14,e-2.75,-4,14,e-2.6,7,[52,48,50]),t.box(-5.4,1.12,n-.12,-2.5,2.55,n-.1,[120,160,230]);for(let[o,l,c,h]of[[-5.5,1,-2.4,1.12],[-5.5,2.55,-2.4,2.68],[-5.5,1,-5.38,2.68],[-2.52,1,-2.4,2.68],[-4,1.1,-3.9,2.6],[-5.4,1.8,-2.5,1.87]])t.box(o,l,n-.12,c,h,n+.12,[96,78,62]);t.box(.6,.98,n,5.6,1.06,n+.62,i(31,.8)),t.box(.6,1.98,n,5.6,2.06,n+.62,i(32,.8));for(let o of[.75,3.1,5.35])t.box(o,.4,n,o+.1,2.05,n+.12,i(33,.6));let r=.95;for(let o=0;o<17;o++){let l=o<9?1.06:2.06;o===9&&(r=.9);let c=.24+.24*fe(8,o,0),h=.24+.4*fe(8,o,1),u=fe(8,o,2);u<.5?t.box(r,l,n+.1,r+c,l+h,n+.48,[176,130,82].map(f=>f*(.75+u))):(t.tube([r+c/2,l,n+.3],[r+c/2,l+h*.8,n+.3],c*.42,c*.42,8,u<.75?[70,112,104]:[132,74,62],0,!0),t.tube([r+c/2,l+h*.8,n+.3],[r+c/2,l+h*.95,n+.3],c*.36,c*.36,8,[92,90,88],0,!0)),r+=c+.08+.1*fe(8,o,3)}for(let o of[-2.4,0,2.4])t.box(-14,Qn,o-.13,14,Qn+.35,o+.13,i(40+o,.55));t.box(-14,Qn+.35,-4,14,Qn+.5,7,[46,36,32]),t.tube([-14,2.72,-2.9],[14,2.72,-2.9],.09,.09,8,[92,78,66]),t.tube([6.3,-3,-3],[6.3,2.72,-2.9],.09,.09,8,[92,78,66]),t.tube([3.75,e,.9],[3.75,e+.16,.9],.13,.13,10,[206,176,120],.7),t.tube([3.75,e+.01,.9],[3.75,e+.17,.9],.07,.07,8,[150,110,70],0,!0),t.box(-3.95,e,.75,-3.5,e+.05,.83,[170,60,50]),t.box(-3.5,e+.005,.765,-3.05,e+.03,.815,[150,154,160]);let a=new be(t.build(),An(s));return a.frustumCulled=!1,a}function Uf(s){let t=new xi,e=Go+.004,i=.5,n=.535,r=[226,206,160];for(let o=0;o<4;o++)for(let l=0;l<6;l++){let c=-i+l*(2*i/6)+.02,h=c+.12;if(o<2){let u=o?i:-n;t.box(c,e,u,h,e+.003,u+.035,r,.7)}else{let u=o===2?i:-n;t.box(u,e,c,u+.035,e+.003,h,r,.7)}}let a=new be(t.build(),An(s));return a.frustumCulled=!1,a}var Oc=null,Hx=.0094,Ho=class{constructor(t){this.u={...t,uMorph:{value:1}},this.mat=An(this.u),this.mat.vertexShader=this.mat.vertexShader.replace("in vec4 aN,aC;","in vec4 aN,aC,aO; uniform float uMorph;").replace("vec4 w=modelMatrix*vec4(position,1.);","vec4 w=modelMatrix*vec4(position.x,mix(aO.w,position.y,uMorph),position.z,1.);").replace("vC=aC;","vC=vec4(mix(aO.rgb,aC.rgb,uMorph),1.);"),this.group=new Oe,this.ground=null,this.trees=null,this.last=null,this.u.uMorph.value=1,this.treeMat=An(t)}show(t,e){let i=We,n=(i-1)*(i-1)*2,r=new Float32Array(n*9),a=new Int8Array(n*12),o=new Uint8Array(n*12),l=new Float32Array(n*12),c=e&&this.last,h=0,u=(m,g)=>{let x=g*i+m;r[h*3]=m/(i-1)-.5,r[h*3+1]=t.h[x],r[h*3+2]=g/(i-1)-.5;for(let d=0;d<3;d++)o[h*4+d]=t.c[x*3+d],l[h*4+d]=(c?this.last.c[x*3+d]:128)/255;o[h*4+3]=255,l[h*4+3]=c?this.last.h[x]:-.03,h++};for(let m=0;m<i-1;m++)for(let g=0;g<i-1;g++)for(let x of[[[g,m],[g,m+1],[g+1,m]],[[g+1,m],[g,m+1],[g+1,m+1]]]){let d=h;for(let[U,O]of x)u(U,O);let p=d*3,y=p+3,v=p+6,S=r[y]-r[p],A=r[y+1]-r[p+1],b=r[y+2]-r[p+2],_=r[v]-r[p],M=r[v+1]-r[p+1],R=r[v+2]-r[p+2],T=A*R-b*M,P=b*_-S*R,D=S*M-A*_,L=127/(Math.hypot(T,P,D)||1);for(let U=0;U<3;U++)a[(d+U)*4]=T*L,a[(d+U)*4+1]=P*L,a[(d+U)*4+2]=D*L}let f=new Le;f.setAttribute("position",new ue(r,3)),f.setAttribute("aN",new ue(a,4,!0)),f.setAttribute("aC",new ue(o,4,!0)),f.setAttribute("aO",new ue(l,4)),this._swap("ground",new be(f,this.mat)),this.last=t,this.u.uMorph.value=e?0:1,this.morphing=!!e,this._swap("trees",t.start?this._trees(t):null)}_swap(t,e){this[t]&&(this[t].geometry.dispose(),this[t].removeFromParent()),this[t]=e,e&&(e.frustumCulled=!1,this.group.add(e))}_trees(t){Oc=Oc||Io();let e=new xi;for(let i=0;i<$i;i++){let n=Oc[i][1];if(!(!n||i===lt.GRASS))for(let r=t.start[i];r<t.start[i+1];r++){let a=r*8,o=t.props[a+3]*Hx,l=Math.cos(t.props[a+4]),c=Math.sin(t.props[a+4]),h=t.props[a+6],u=[Math.floor(h/65536),Math.floor(h/256)%256,h%256];for(let f=0;f<n.count;f++){let m=n.p[f*3],g=n.p[f*3+1],x=n.p[f*3+2],d=n.n[f*4],p=n.n[f*4+2],y=n.c[f*4+3]>80;e.p.push(t.props[a]+(m*l-x*c)*o,t.props[a+1]+g*o,t.props[a+2]+(m*c+x*l)*o),e.n.push(d*l-p*c,n.n[f*4+1],d*c+p*l,0);for(let v=0;v<3;v++)e.c.push(y?Math.min(255,u[v]*n.c[f*4+v]/255*1.12):n.c[f*4+v]);e.c.push(255)}}}return new be(e.build(),this.treeMat)}update(t){this.morphing&&(this.u.uMorph.value=Math.min(1,this.u.uMorph.value+t*1.7),this.u.uMorph.value>=1&&(this.morphing=!1))}dispose(){this._swap("ground",null),this._swap("trees",null)}};var Vx=s=>Math.max(1,s/270),Bc=(s,t=1,e=1)=>{let i=Math.tan(s.fov*Math.PI/360);return Pt(Math.max(.72/(i*e),.78/(i*s.aspect*t))*1.1,1.55,4.4)},Vo=class{constructor(t){this.cam=t,this.goal={x:0,z:0,D:100,yaw:.785,pitch:.7},this.cur={...this.goal},this.ground=0,this.dir=new z,this.target=new z,this.inside=0,this.alt=100}setWorld(t){this.world=t,this.S=t.m.side,this.vexMax=Uo(this.S,t.m.relief)}home(){return Bc(this.cam)*this.S}get maxD(){return this.home()*1.25}set(t,e){Object.assign(this.goal,t),this._limit(),e&&(Object.assign(this.cur,this.goal),this.ground=this._height(this.cur.x,this.cur.z))}_limit(){let t=this.goal,e=this.S/2;t.x=Pt(t.x,-e,e),t.z=Pt(t.z,-e,e),t.D=Pt(t.D,3.2,this.maxD);let i=Ue(.03,.42,Ht(.08,.7,t.D/this.S));t.pitch=Pt(t.pitch,i,1.5)}vex(t=this.cur.D){let e=Ht(0,1,(Math.log2(t/this.S)+4.2)/4.2);return Ue(1,this.vexMax,e)}_height(t,e){let i=this.world.sample(t,e,Math.max(1,this.cur.D*.012));return Math.max(i.h,i.water)}pan(t,e,i){let n=this.goal,r=2*Math.tan(this.cam.fov*Math.PI/360)*n.D/i,a=Math.sin(n.yaw),o=Math.cos(n.yaw),l=Math.min(3,1/Math.max(.3,Math.sin(n.pitch)));n.x+=(-t*o-e*a*l)*r,n.z+=(t*a-e*o*l)*r,this._limit()}turn(t,e){this.goal.yaw+=t,this.goal.pitch+=e,this._limit()}zoom(t,e){let i=this.goal,n=i.D;i.D=Pt(i.D*t,3.2,this.maxD);let r=1-i.D/n;if(e&&r>0)i.x+=(e.x-i.x)*r,i.z+=(e.z-i.z)*r;else if(r<0){let o=Ht(.5,1.1,i.D/this.S)*Math.min(1,-r*2);i.x*=1-o,i.z*=1-o}let a=Ue(.42,.72,Ht(.02,.6,i.D/this.S));i.pitch+=(a-i.pitch)*Math.min(.35,Math.abs(r)*.5),this._limit()}update(t){let e=this.cur,i=this.goal,n=1-Math.exp(-t*11);e.x+=(i.x-e.x)*n,e.z+=(i.z-e.z)*n,e.D*=Math.pow(i.D/e.D,n),e.yaw+=(i.yaw-e.yaw)*n,e.pitch+=(i.pitch-e.pitch)*n,this.place()}place(){let t=this.cur,e=this.S,i=this.vex(),n=Vx(t.D);Jt.uVex.value=i,Jt.uZoom.value=n;let r=Ht(.5,1.2,t.D/e),a=this._height(t.x,t.z)*(1-r)+.05*e/i*r;this.ground+=(a-this.ground)*.25;let o=Ue(1.7,0,Ht(4,40,t.D)),l=this.ground*i+o;this.target.set(t.x,l,t.z);let c=Math.cos(t.pitch),h=Math.sin(t.pitch);this.dir.set(Math.sin(t.yaw)*c,h,Math.cos(t.yaw)*c);let u=this.cam.position.copy(this.target).addScaledVector(this.dir,t.D),f=e/2;if(Math.abs(u.x)<f&&Math.abs(u.z)<f){let g=this.world.sample(u.x,u.z,1),x=Math.max(g.h,g.water)*i+Math.min(1.5+t.D*.02,12);u.y<x&&(u.y=x),this.alt=u.y-Math.max(g.h,g.water)*i}else{this.alt=u.y;let g=f*1;if(t.D<e*.5){u.x=Pt(u.x,-g+1,g-1),u.z=Pt(u.z,-g+1,g-1);let x=this.world.sample(u.x,u.z,1);u.y=Math.max(u.y,Math.max(x.h,x.water)*i+1.6),this.alt=u.y-Math.max(x.h,x.water)*i}}this.cam.lookAt(this.target),this.inside=1-Ht(.2,.62,t.D/e);let m=Pt(this.alt*.12,.12,t.D*.08+.05);this.cam.near=m,this.cam.far=Math.max(e*5,t.D*4),this.cam.updateProjectionMatrix(),this.cam.updateMatrixWorld()}pick(t,e){let i=new z(t,e,.5).unproject(this.cam).sub(this.cam.position).normalize(),n=this.cam.position,r=this.cur,a=0,o=Math.max(this.world.m.relief*2.2,60)*Jt.uVex.value;return n.y>o&&i.y<0&&(a=(o-n.y)/i.y),this.world.pick(n.x+i.x*a,n.y+i.y*a,n.z+i.z*a,i.x,i.y,i.z,this.S*4+r.D*2,Jt.uVex.value,r.D<140)}};var kc=[{id:"hand",name:"Move",hint:"Drag to move, double tap to fly closer."},{id:"raise",name:"Raise",hint:"Pull the ground up."},{id:"lower",name:"Lower",hint:"Push the ground down. Below sea level it floods."},{id:"smooth",name:"Smooth",hint:"Soften bumps and cliffs."},{id:"flatten",name:"Flatten",hint:"Level the ground to where you start."},{id:"dig",name:"Dig",hint:"Carve real holes and open caves. Works up close."},{id:"water",name:"Water",hint:"Paint pools. Drag downhill for a stream."},{id:"drain",name:"Drain",hint:"Fill water in with land."},{id:"biome",name:"Biome",hint:"Paint a climate over the land."},{id:"forest",name:"Forest",hint:"Plant or clear trees."}],Wx={dig:.2,water:.12,drain:.09,biome:.06,forest:.09},qx={raise:[1,.86,.5],lower:[.95,.6,.35],smooth:[.9,.9,.8],flatten:[.9,.9,.8],dig:[1,.45,.3],water:[.4,.8,1],drain:[.9,.75,.45],biome:[.75,1,.55],forest:[.45,.95,.5]},Xx={raise:"earth",lower:"earth",smooth:"earth",flatten:"earth",dig:"dig",water:"water",drain:"earth",biome:"paint",forest:"leaf"},Wo=class{constructor(t){this.app=t,this.id="hand",this.size=.4,this.strength=.55,this.biome=$t.FOREST,this.clear=!1,this.down=!1,this.wait=0,this.ctx=null,this.at=null,this.strokes=0,this.areas=[]}radius(){let t=this.app.god.cur.D,e=this.app.god.S,i=this.size*this.size*.55+.012;return this.id==="dig"?Pt(i*t,1.4,22):Pt(i*t,3,e*.3)}begin(t){return!t||this.id==="hand"?!1:(this.down=!0,this.wait=0,this.ctx={biome:this.biome,clear:this.clear},this.app.world.edits.begin(),this.area=null,this.at=t,!0)}move(t){t&&(this.at=t)}end(){this.down&&(this.down=!1,this.app.world&&this._commit()&&(this.strokes++,this.app.changed()))}_commit(){return this.app.world.edits.commit()?(this.areas.push(this.area),this.areas.length>64&&this.areas.shift(),!0):!1}cancel(){this.down&&(this.down=!1,this._commit()&&this.undo(!0))}undo(t){let e=this.app.world;if(this.down||!e||!e.edits.undo())return!1;let i=this.areas.pop();return i?this.app.terrain.touch(i):this.app.terrain.touchAll(),this.app.gfx.shadowDirty=!0,this.app.changed(),t||this.app.sound.play("undo"),!0}update(t){if(!this.down||(this.wait-=t,this.wait>0||!this.at))return;this.wait=Wx[this.id]||.075;let e=this.app.world,i=this.radius(),n=this.at,r;if(this.id==="dig"){let a=this.app.gfx.cam.position,o=i*.45/Math.max(1,Math.hypot(a.x-n.x,a.y-n.y,a.z-n.z));r=e.edits.dig(n.x+(a.x-n.x)*o,n.y+(a.y-n.y)*o,n.z+(a.z-n.z)*o,i),n.y<e.floor+1.5&&!this.told&&(this.told=!0,this.app.ui.toast("You reached the cardboard floor."))}else r=e.edits.stamp(e,this.id,n.x,n.z,i,this.strength,this.ctx);if(r){let a=this.area;this.area=a?{x0:Math.min(a.x0,r.x0),z0:Math.min(a.z0,r.z0),x1:Math.max(a.x1,r.x1),z1:Math.max(a.z1,r.z1)}:{x0:r.x0,z0:r.z0,x1:r.x1,z1:r.z1},this.app.terrain.touch(r),(this.beat=(this.beat||0)+1)%3===1&&this.app.sound.play(Xx[this.id],this.strength),this.app.gfx.shadowDirty=!0}this.repick=!0}ring(t){let e=Jt.uBrush.value;if(!t||this.id==="hand"){e.w=0;return}e.set(t.x,t.z,this.radius(),1),Jt.uBrushCol.value.set(...qx[this.id])}};var qo=class{constructor(t,e){this.app=t,this.el=e,this.pts=new Map,this.keys=new Set,this.mode="",this.hover=null,this.lastTap=0,this.tapAt=[0,0],e.style.touchAction="none",e.addEventListener("pointerdown",i=>this.down(i)),e.addEventListener("pointermove",i=>this.move(i));for(let i of["pointerup","pointercancel"])e.addEventListener(i,n=>this.up(n));e.addEventListener("pointerleave",()=>{this.hover=null}),e.addEventListener("contextmenu",i=>i.preventDefault()),e.addEventListener("wheel",i=>this.wheel(i),{passive:!1}),window.addEventListener("keydown",i=>this.key(i,!0)),window.addEventListener("keyup",i=>this.key(i,!1)),window.addEventListener("blur",()=>{this.keys.clear(),this.release()})}release(){this.pts.clear(),this.mode="",clearTimeout(this.timer),this.app.mode==="play"&&this.app.tools.end()}ndc(t,e){return[t/window.innerWidth*2-1,1-e/window.innerHeight*2]}pick(t,e){return this.app.world?this.app.god.pick(...this.ndc(t,e)):null}down(t){this.app.sound.start(),document.activeElement&&document.activeElement!==document.body&&document.activeElement.blur();try{this.el.setPointerCapture(t.pointerId)}catch{}let e={x:t.clientX,y:t.clientY,sx:t.clientX,sy:t.clientY,t:performance.now()};if(this.pts.set(t.pointerId,e),this.app.mode!=="play"){this.mode="menu",this.turned=0;return}let i=this.app.tools;if(this.pts.size===2){clearTimeout(this.timer),i.down&&i.cancel(),this.mode="two";let[n,r]=[...this.pts.values()];this.g=this._pair(n,r),this.anchor=this.pick(this.g.x,this.g.y);return}if(!(this.pts.size>2))if(t.pointerType==="mouse"&&t.button===2)this.mode="turn";else if(t.pointerType==="mouse"&&t.button===1)this.mode="pan",t.preventDefault();else if(i.id==="hand")if(this.mode="pan",e.t-this.lastTap<330&&Math.hypot(e.x-this.tapAt[0],e.y-this.tapAt[1])<24){let n=this.pick(e.x,e.y);n&&this.app.god.set({x:n.x,z:n.z,D:this.app.god.goal.D*.36}),this.lastTap=0}else this.lastTap=e.t,this.tapAt=[e.x,e.y];else{this.mode="tool";let n=()=>{this.mode==="tool"&&!i.down&&(this.hover=[e.x,e.y],i.begin(this.pick(e.x,e.y)))};t.pointerType==="mouse"?n():this.timer=setTimeout(n,95),this.go=n}}_pair(t,e){return{x:(t.x+e.x)/2,y:(t.y+e.y)/2,d:Math.max(20,Math.hypot(t.x-e.x,t.y-e.y)),a:Math.atan2(e.y-t.y,e.x-t.x)}}move(t){let e=this.pts.get(t.pointerId),i=this.app,n=i.god;if((t.pointerType==="mouse"||e)&&(this.hover=[t.clientX,t.clientY]),!e)return;let r=t.clientX-e.x,a=t.clientY-e.y;e.x=t.clientX,e.y=t.clientY;let o=i.settings.speed;if(this.mode==="menu"){i.menuDrag(r,a),this.turned+=Math.abs(r);return}if(i.mode==="play"){if(this.mode==="pan")n.pan(r,a,window.innerHeight);else if(this.mode==="turn")n.turn(-r*.006*o,a*.005*o*(i.settings.invert?-1:1));else if(this.mode==="tool")!i.tools.down&&Math.hypot(e.x-e.sx,e.y-e.sy)>7&&(clearTimeout(this.timer),this.go()),i.tools.move(this.pick(e.x,e.y));else if(this.mode==="two"&&this.pts.size>=2){let[l,c]=[...this.pts.values()],h=this._pair(l,c),u=this.g,f=h.a-u.a;f>Math.PI&&(f-=2*Math.PI),f<-Math.PI&&(f+=2*Math.PI),n.zoom(u.d/h.d,this.anchor),n.turn(f*o,0),n.pan(h.x-u.x,h.y-u.y,window.innerHeight),this.g=h}}}up(t){if(!this.pts.delete(t.pointerId))return;let e=this.app;if(this.mode==="menu"){this.turned<8&&e.menuTap(...this.ndc(t.clientX,t.clientY)),this.mode="";return}this.mode==="tool"&&(clearTimeout(this.timer),!e.tools.down&&t.type==="pointerup"&&(this.go(),e.tools.update(1)),e.tools.end(),t.pointerType!=="mouse"&&(this.hover=null)),this.pts.size===1&&this.mode==="two"&&(this.mode="rest"),this.pts.size||(this.mode="")}wheel(t){t.preventDefault();let e=this.app;if(e.mode!=="play")return;let i=Math.max(-120,Math.min(120,t.deltaMode?t.deltaY*30:t.deltaY));if(t.ctrlKey&&e.tools.id!=="hand"){e.ui.setSize(e.tools.size+(i<0?.04:-.04));return}e.god.zoom(Math.exp(i*.0021),i<0?this.pick(t.clientX,t.clientY):null)}key(t,e){let i=t.target;if(i&&/^(INPUT|TEXTAREA|SELECT)$/.test(i.tagName)&&i.type!=="range")return;let n=this.app,r=t.key.length===1?t.key.toLowerCase():t.key;if(!e){this.keys.delete(r);return}if(!t.repeat){if(r==="Escape"){n.ui.escape();return}if(!n.ui.modal){if(n.mode==="menu"){r==="ArrowLeft"&&n.select(n.sel-1),r==="ArrowRight"&&n.select(n.sel+1);return}if(n.mode==="play"){if((t.ctrlKey||t.metaKey)&&r==="z"){n.tools.undo(),t.preventDefault();return}t.ctrlKey||t.metaKey||t.altKey||(/^[0-9]$/.test(r)?n.ui.pickTool(+r):r==="["?n.ui.setSize(n.tools.size-.06):r==="]"?n.ui.setSize(n.tools.size+.06):r==="z"?n.tools.undo():r==="h"?n.ui.hide():r==="p"?n.ui.setCycle(!n.cycle):r==="Home"?n.goHome():(this.keys.add(r),/^Arrow| /.test(r)&&t.preventDefault()))}}}}update(t){let e=this.keys,i=this.app,n=i.settings.speed;if(!e.size||i.mode!=="play")return;let r=(f,m)=>(e.has(f)?1:0)-(e.has(m)?1:0),a=window.innerHeight*t*.75*n,o=r("d","a")+r("ArrowRight","ArrowLeft"),l=r("s","w")+r("ArrowDown","ArrowUp");(o||l)&&i.god.pan(-o*a,-l*a,window.innerHeight);let c=r("q","e"),h=r("r","f");(c||h)&&i.god.turn(c*t*1.5*n,h*t*.9*n);let u=r("-","=")+r("PageDown","PageUp");u&&i.god.zoom(Math.exp(u*t*1.6))}};var Xo=class{constructor(){this.db=null,this.memory=[null,null,null],this.lasting=!1}async open(){try{this.db=await new Promise((t,e)=>{let i=indexedDB.open("my-boxed-universe",1);i.onupgradeneeded=()=>i.result.createObjectStore("boxes"),i.onsuccess=()=>t(i.result),i.onerror=()=>e(i.error),i.onblocked=()=>e(new Error("blocked"))}),this.lasting=!0,navigator.storage&&navigator.storage.persist&&navigator.storage.persist().catch(()=>{})}catch{this.db=null}}_run(t,e){return new Promise((i,n)=>{let r=this.db.transaction("boxes",t),a=e(r.objectStore("boxes"));r.oncomplete=()=>i(a&&a.result),r.onerror=r.onabort=()=>n(r.error||new Error("storage failed"))})}async all(){return Promise.all([0,1,2].map(t=>this.get(t)))}async get(t){if(!this.db)return this.memory[t];try{return await this._run("readonly",e=>e.get(t))||null}catch{return this.memory[t]}}async put(t,e){this.memory[t]=e,this.db&&await this._run("readwrite",i=>i.put(e,t))}async remove(t){this.memory[t]=null,this.db&&await this._run("readwrite",e=>e.delete(t))}};var Ff=[77,66,85,49];function Of(s){let t=-1;for(let e=0;e<s.length;e++){t^=s[e];for(let i=0;i<8;i++)t=t>>>1^3988292384&-(t&1)}return~t>>>0}async function Bf(s,t){let e=new Response(new Blob([s]).stream().pipeThrough(t));return new Uint8Array(await e.arrayBuffer())}var ti=(s,t,e,i)=>Number.isFinite(+s)?Pt(+s,t,e):i;function Yx(s={}){let t=Sr();return{seed:String(s.seed??t.seed).slice(0,60),size:Ds.some(e=>e.id===s.size)?s.size:pn().id,land:ti(s.land,.1,.92,t.land),mountains:ti(s.mountains,0,1,t.mountains),heat:ti(s.heat,-1,1,0),rain:ti(s.rain,-1,1,0),strange:ti(s.strange,0,1,t.strange)}}function Yo(s){let t=Yx(s.params),e=pn(t.size).side/2,i=s.cam||{};return{v:1,gen:ti(s.gen,1,1e6,1),name:String(s.name||"Unnamed box").trim().slice(0,40)||"Unnamed box",params:t,time:ti(s.time,0,23.999,9),cycle:s.cycle!==!1,bright:ti(s.bright,.2,2,1),cam:{x:ti(i.x,-e,e,0),z:ti(i.z,-e,e,0),D:ti(i.D,3,e*8,e*4),yaw:ti(i.yaw,-1e4,1e4,.785),pitch:ti(i.pitch,.05,1.55,.7)},edits:s.edits,preview:s.preview,created:ti(s.created,0,1e15,Date.now()),played:ti(s.played,0,1e15,Date.now()),minutes:ti(s.minutes,0,1e9,0)}}async function kf(s){let t=s.preview,e=Int16Array.from(t?t.h:[],f=>Math.round(f*3e4)),i=[s.edits,e,t?t.c:new Uint8Array(0),t?t.props:new Float32Array(0),t&&t.start?t.start:new Uint32Array(0)].map(f=>new Uint8Array(f.buffer,f.byteOffset,f.byteLength)),{edits:n,preview:r,...a}=s,o=new TextEncoder().encode(JSON.stringify({meta:a,sizes:i.map(f=>f.length)})),l=new Uint8Array(4+o.length+i.reduce((f,m)=>f+m.length,0));new DataView(l.buffer).setUint32(0,o.length,!0),l.set(o,4);let c=4+o.length;for(let f of i)l.set(f,c),c+=f.length;let h=0;typeof CompressionStream<"u"&&(l=await Bf(l,new CompressionStream("gzip")),h=1);let u=new Uint8Array(9+l.length);return u.set(Ff),u[4]=h,new DataView(u.buffer).setUint32(5,Of(l),!0),u.set(l,9),u.buffer}async function zf(s){let t=new Uint8Array(s);if(t.length<20||Ff.some((i,n)=>t[n]!==i))throw new Error("This file is not a box.");let e=t.subarray(9);if(Of(e)!==new DataView(t.buffer,t.byteOffset).getUint32(5,!0))throw new Error("This box file is damaged.");try{if(t[4]){if(typeof DecompressionStream>"u")throw new Error("old");e=await Bf(e,new DecompressionStream("gzip"))}else e=e.slice();let i=new DataView(e.buffer).getUint32(0,!0),{meta:n,sizes:r}=JSON.parse(new TextDecoder().decode(e.subarray(4,4+i))),a=4+i,o=r.map(u=>{let f=e.slice(a,a+u);return a+=u,f}),l=Float32Array.from(new Int16Array(o[1].buffer),u=>u/3e4),c=new Uint32Array(o[4].buffer),h=l.length?{h:l,c:o[2],props:new Float32Array(o[3].buffer),start:c.length?c:null}:null;return Yo({...n,edits:o[0],preview:h})}catch(i){throw new Error(i.message==="old"?"This browser is too old to read packed box files.":"This box file is damaged.")}}var Hf="mbu-settings",Zo={low:{px:16,encl:23,clouds:22,queue:2,keep:260,vol:96,dense:!1,grass:1.6,grassFar:34,treeNear:32,shadow:1024,every:4,lines:360,workers:2},medium:{px:7.5,encl:34,clouds:50,queue:2,keep:420,vol:128,dense:!0,grass:1.25,grassFar:52,treeNear:80,shadow:1536,every:2,lines:432,workers:3},high:{px:5,encl:40,clouds:90,queue:3,keep:700,vol:192,dense:!0,grass:1,grassFar:80,treeNear:130,shadow:2048,every:1,lines:540,workers:4}},zc={fine:1.35,normal:1,chunky:.62},Gf=()=>{let s=matchMedia("(pointer: coarse)").matches,t=navigator.hardwareConcurrency||4,e=navigator.deviceMemory||4;return s?t>=8&&e>=8?"medium":"low":t>=8&&e>=8?"medium":t<=2||e<=2?"low":"medium"};function Vf(){let s={quality:Gf(),pixels:"normal",auto:!0,shadows:!0,volume:.7,stats:!1,invert:!1,speed:1};try{let t=JSON.parse(localStorage.getItem(Hf)||"{}");for(let e in s)typeof t[e]==typeof s[e]&&(s[e]=t[e])}catch{}return Zo[s.quality]||(s.quality=Gf()),zc[s.pixels]||(s.pixels="normal"),s}function Wf(s){try{localStorage.setItem(Hf,JSON.stringify(s))}catch{}}var Ko=class{constructor(t){this.volume=t,this.ctx=null,this.next=0,this.env={inside:0,day:1,sea:0,green:0,high:0,cold:0,menu:1}}start(){if(this.ctx){this.ctx.state==="suspended"&&this.ctx.resume().catch(()=>{});return}let t=window.AudioContext||window.webkitAudioContext;if(!t)return;let e=this.ctx=new t;this.out=e.createGain(),this.out.gain.value=this.volume;let i=e.createDynamicsCompressor();this.out.connect(i),i.connect(e.destination);let n=e.sampleRate*3,r=this.noise=e.createBuffer(1,n,e.sampleRate),a=r.getChannelData(0),o=0;for(let f=0;f<n;f++)o=o*.86+(Math.random()*2-1)*.3,a[f]=o;let l=(f,m,g)=>{let x=e.createBufferSource(),d=e.createBiquadFilter(),p=e.createGain();return x.buffer=r,x.loop=!0,x.playbackRate.value=.8+Math.random()*.4,d.type=f,d.frequency.value=m,d.Q.value=g,p.gain.value=0,x.connect(d),d.connect(p),p.connect(this.out),x.start(0,Math.random()*2),{f:d,g:p}};this.wind=l("bandpass",420,.7),this.sea=l("lowpass",520,.3),this.room=l("lowpass",150,.5);let c=e.createOscillator(),h=e.createOscillator(),u=this.hum=e.createGain();c.frequency.value=120,h.frequency.value=240,h.type="triangle",u.gain.value=0,c.connect(u),h.connect(u),u.connect(this.out),c.start(),h.start()}setVolume(t){this.volume=t,this.ctx&&this.out.gain.setTargetAtTime(t,this.ctx.currentTime,.05)}pause(t){this.ctx&&(t?this.ctx.suspend():this.ctx.resume()).catch(()=>{})}update(t){if(this.env=t,!this.ctx||this.ctx.state!=="running")return;let e=this.ctx.currentTime,i=(r,a)=>r.setTargetAtTime(a,e,.6),n=.75+.25*Math.sin(e*.37)*Math.sin(e*.23+1);i(this.wind.g.gain,t.inside*(.05+.3*t.high)*n),i(this.wind.f.frequency,320+420*t.high*n),i(this.sea.g.gain,t.inside*t.sea*.4*(.7+.3*Math.sin(e*.55))),i(this.room.g.gain,(1-t.inside)*.22),i(this.hum.gain,(1-t.inside)*t.day*.012),e>this.next&&t.inside>.3&&(this.next=e+.35+Math.random()*(t.day>.4?2.6:.9),t.green>.2&&Math.random()<t.green&&(t.day>.35?this._bird(e,t):t.day<.1&&t.cold<.5&&this._cricket(e,t)))}_tone(t,e,i,n,r,a="sine",o=0){let l=this.ctx,c=l.createOscillator(),h=l.createGain(),u=l.createStereoPanner?l.createStereoPanner():null;c.type=a,c.frequency.setValueAtTime(e,t),c.frequency.exponentialRampToValueAtTime(Math.max(20,i),t+n),h.gain.setValueAtTime(1e-4,t),h.gain.linearRampToValueAtTime(r,t+Math.min(.02,n*.3)),h.gain.exponentialRampToValueAtTime(1e-4,t+n),c.connect(h),u?(u.pan.value=o,h.connect(u),u.connect(this.out)):h.connect(this.out),c.start(t),c.stop(t+n+.02)}_burst(t,e,i,n,r,a="bandpass",o=e){let l=this.ctx,c=l.createBufferSource(),h=l.createBiquadFilter(),u=l.createGain();c.buffer=this.noise,h.type=a,h.Q.value=i,h.frequency.setValueAtTime(e,t),h.frequency.exponentialRampToValueAtTime(o,t+n),u.gain.setValueAtTime(1e-4,t),u.gain.linearRampToValueAtTime(r,t+n*.15),u.gain.exponentialRampToValueAtTime(1e-4,t+n),c.connect(h),h.connect(u),u.connect(this.out),c.start(t,Math.random()*2),c.stop(t+n+.02)}_bird(t,e){let i=1900+Math.random()*2300,n=2+Math.floor(Math.random()*5),r=Math.random()*1.6-.8,a=Math.random(),o=.035*e.inside;for(let l=0;l<n;l++)this._tone(t+l*(.09+a*.08),i*(1+.12*Math.sin(l*2.3+a*6)),i*(.8+.5*a),.07+.06*a,o,"sine",r)}_cricket(t,e){let i=4100+Math.random()*700,n=Math.random()*1.8-.9;for(let r=0;r<6;r++)this._tone(t+r*.045,i,i*.99,.03,.014*e.inside,"triangle",n)}play(t,e=.5){if(!this.ctx||this.ctx.state!=="running")return;let i=this.ctx.currentTime;if(t==="click")this._burst(i,1900,1.4,.05,.3),this._tone(i,240,150,.05,.06,"triangle");else if(t==="flaps")for(let n=0;n<9;n++)this._burst(i+n*.11+Math.random()*.05,700+Math.random()*1700,.8,.1+Math.random()*.14,.35+Math.random()*.3);else t==="lamp"?(this._tone(i,2600,900,.03,.12,"square"),this._tone(i+.03,118,121,.7,.05,"triangle")):t==="earth"?this._burst(i,90+90*e,.6,.3,.7,"lowpass",60):t==="dig"?(this._burst(i,900,.7,.16,.6,"bandpass",260),this._burst(i+.03,160,.6,.24,.8,"lowpass",70)):t==="water"?(this._burst(i,500,1.2,.3,.35,"bandpass",1100),this._tone(i+Math.random()*.1,380+Math.random()*300,900,.09,.05)):t==="leaf"?this._burst(i,2600,.6,.2,.25,"bandpass",3600):t==="paint"?this._burst(i,1300,.5,.18,.2,"bandpass",800):t==="undo"&&this._tone(i,520,300,.12,.08,"triangle")}};var Ne=s=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter">${s}</svg>`,Bs={hand:Ne('<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>'),raise:Ne('<path d="M2 20h20M4 20l8-11 8 11"/><path d="M12 6V2M10 4l2-2 2 2"/>'),lower:Ne('<path d="M2 8h4l6 11 6-11h4"/><path d="M12 2v7M9.5 6.5L12 9l2.5-2.5"/>'),smooth:Ne('<path d="M2 17c4 0 5-8 10-8s6 8 10 8"/><path d="M2 21h20" opacity=".5"/>'),flatten:Ne('<path d="M2 14h20M2 19h20" /><path d="M12 3v7M9.5 7.5L12 10l2.5-2.5"/>'),dig:Ne('<path d="M14 4l6 6M17 7l-8 8M9 15l-3-3-3 6v3h3l6-3z"/>'),water:Ne('<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/><path d="M9.5 14.5A2.6 2.6 0 0 0 12 17"/>'),drain:Ne('<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/><path d="M4 4l16 16"/>'),biome:Ne('<path d="M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3z"/><path d="M13 13h8v8h-8z" fill="currentColor"/>'),forest:Ne('<path d="M9 3l5 8H4zM9 9l6 8H3zM9 17v4M18 9l3 5h-6zM18 14v7"/>'),undo:Ne('<path d="M4 9h10a5 5 0 0 1 0 10H8M8 4.5L3.5 9 8 13.5"/>'),gear:Ne('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><path d="M13 4.5h4v5h-4zM7 14.5h4v5H7z"/>'),full:Ne('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'),box:Ne('<path d="M3 10l9-4 9 4-9 4zM3 10v7l9 4 9-4v-7M12 14v7"/>'),left:Ne('<path d="M15 4l-8 8 8 8"/>'),right:Ne('<path d="M9 4l8 8-8 8"/>'),close:Ne('<path d="M5 5l14 14M19 5L5 19"/>'),dice:Ne('<path d="M4 4h16v16H4z"/><path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01" stroke-width="2.8"/>'),home:Ne('<path d="M4 4h16v16H4z"/><path d="M8 8h8v8H8z" fill="currentColor"/>'),plus:Ne('<path d="M12 5v14M5 12h14"/>'),minus:Ne('<path d="M5 12h14"/>'),tiltup:Ne('<path d="M4 18l16-6M4 18h16M9 6l3-3 3 3"/>'),tiltdown:Ne('<path d="M4 20L16 6M4 20h16M17 11l3 3 3-3"/>'),eye:Ne('<path d="M2 12c4-7 16-7 20 0-4 7-16 7-20 0z"/><path d="M10.5 10.5h3v3h-3z"/>')};var st=(s,t={},...e)=>{let i=document.createElement(s);for(let n in t){let r=t[n];r==null||r===!1||(n==="class"?i.className=r:n==="html"?i.innerHTML=r:n.startsWith("on")?i.addEventListener(n.slice(2),r):n in i&&n!=="list"?i[n]=r:i.setAttribute(n,r))}return i.append(...e.filter(n=>n!=null&&n!==!1)),i},wi=(s,t,e,i={})=>st("button",{class:"icon",html:Bs[s],onclick:e,title:t,"aria-label":t,...i}),qf=s=>s>=1e3?`${s/1024>=10||s%1024===0?Math.round(s/1024):(s/1024).toFixed(1)} km`:`${s} m`,Zx=()=>document.fullscreenEnabled||document.webkitFullscreenEnabled,Jo=class{constructor(t){this.app=t,this.root=document.getElementById("ui"),this.modal=null,this.hidden=!1,this.note=st("div",{class:"toast",role:"status"}),this.layer=st("div",{class:"layer"}),this.over=st("div",{class:"over"}),this.perf=st("pre",{class:"perf",hidden:!0}),this.root.append(this.layer,this.over,this.note,this.perf),this.root.addEventListener("click",i=>{i.target.closest("button")&&(t.sound.start(),t.sound.play("click"))});let e=()=>{this.root.classList.toggle("is-full",!!(document.fullscreenElement||document.webkitFullscreenElement))};document.addEventListener("fullscreenchange",e),document.addEventListener("webkitfullscreenchange",e),this.root.classList.toggle("touch",matchMedia("(pointer: coarse)").matches)}toast(t,e=3800){this.note.textContent=t,this.note.classList.add("on"),clearTimeout(this.noteT),this.noteT=setTimeout(()=>this.note.classList.remove("on"),e)}full(){let t=document,e=t.documentElement;if(t.fullscreenElement||t.webkitFullscreenElement){(t.exitFullscreen||t.webkitExitFullscreen).call(t);return}let i=e.requestFullscreen||e.webkitRequestFullscreen;if(!i||!Zx()){this.toast("This browser has no fullscreen mode. Add the page to your home screen instead.",6e3);return}let n=i.call(e,{navigationUI:"hide"});n&&n.catch&&n.catch(()=>this.toast("Fullscreen was refused by the browser."))}fullButton(){return st("button",{class:"plain fullbtn",onclick:()=>this.full(),html:`${Bs.full}<span>Fullscreen</span>`})}menu(){let t=this.app,e=t.sel,i=t.slots[e].data;this.closeModal(),this.layer.className="layer menu";let n=[wi("left","Previous place",()=>t.select(e-1),{class:"icon arrow prev",disabled:e===0}),wi("right","Next place",()=>t.select(e+1),{class:"icon arrow next",disabled:e===2})],r=st("div",{class:"dots",role:"tablist","aria-label":"Places on the bench"},...[0,1,2].map(o=>st("button",{class:`dot${o===e?" on":""}${t.slots[o].data?" used":""}`,role:"tab","aria-selected":o===e?"true":"false","aria-label":`Place ${o+1}: ${t.slots[o].data?t.slots[o].data.name:"empty"}`,onclick:()=>t.select(o)}))),a;if(i){let o=pn(i.params.size),l=Math.floor(i.minutes/60),c=Math.round(i.minutes%60);a=st("section",{class:"label"},st("div",{class:"stub"},st("span",{},`Box ${e+1} of 3`),st("span",{},`${o.name}, ${qf(o.side)} wide`)),st("h2",{},i.name),st("dl",{},st("div",{},st("dt",{},"Seed"),st("dd",{},i.params.seed)),st("div",{},st("dt",{},"Hour"),st("dd",{},bc(i.time))),st("div",{},st("dt",{},"Watched"),st("dd",{},l?`${l} h ${c} min`:`${c} min`))),st("button",{class:"main",onclick:()=>t.open(e)},"Look inside"),st("div",{class:"row"},st("button",{onclick:()=>this.renameBox(e)},"Rename"),st("button",{onclick:()=>t.exportBox(e)},"Export"),st("button",{class:"bad",onclick:()=>this.confirmRemove(e)},"Throw away")))}else{let o=st("input",{type:"file",hidden:!0,onchange:l=>{let c=l.target.files[0];l.target.value="",c&&t.importBox(e,c)}});a=st("section",{class:"label"},st("div",{class:"stub"},st("span",{},`Place ${e+1} of 3`),st("span",{},"Empty")),st("h2",{},"Room for a box"),st("p",{},"Every box holds one world. Open a new one and it starts to form."),st("button",{class:"main",onclick:()=>this.form()},"New box"),st("div",{class:"row"},st("button",{onclick:()=>o.click()},"Import a box file"),o))}this.layer.replaceChildren(st("header",{},st("h1",{},"My Boxed",st("br"),"Universe"),st("nav",{},this.fullButton(),wi("gear","Settings",()=>this.settings()))),...n,st("div",{class:"foot"},a,r))}busy(t){if(this.modal&&this.closeModal(),this.layer.classList.contains("busy")){this.layer.querySelector("p").textContent=t;return}this.layer.className="layer busy",this.layer.replaceChildren(st("p",{role:"status"},t))}dialog(t,e,...i){this.closeModal();let n=document.activeElement,r=st("div",{class:`sheet ${t}`,role:"dialog","aria-modal":"true","aria-label":e},st("div",{class:"tape"}),st("div",{class:"sheethead"},st("h2",{},e),wi("close","Close",()=>this.closeModal())),...i);this.modal=st("div",{class:"shade",onpointerdown:o=>{o.target===this.modal&&this.closeModal()}},r),this.modal.back=n,this.over.replaceChildren(this.modal);let a=r.querySelector("input,.main,button");return a&&!this.root.classList.contains("touch")&&a.focus(),r}closeModal(){if(!this.modal)return;let t=this.modal.back;this.modal=null,this.over.replaceChildren(),t&&t.isConnected&&t.focus()}escape(){this.modal?this.closeModal():this.app.mode==="play"&&(this.hidden?this.hide():this.app.tools.id!=="hand"?this.pickTool(1):this.settings())}slider(t,e,i,n,r,a,o){let l=o?null:st("output",{},""),c=f=>{l&&(l.textContent=`${Math.round((f-i)/(n-i)*100)}%`)},h=st("input",{type:"range",min:i,max:n,step:r,value:e,"aria-label":t,oninput:f=>{c(+f.target.value),a(+f.target.value)}});c(e);let u=st("label",{class:"slide"},st("span",{class:"name"},t,l),h,o?st("span",{class:"ends"},st("i",{},o[0]),st("i",{},o[1])):null);return u.input=h,u.show=c,u}choice(t,e,i,n){let r=st("div",{class:"choice",role:"radiogroup","aria-label":t}),a=o=>r.replaceChildren(...e.map(([l,c])=>st("button",{type:"button",role:"radio","aria-checked":l===o?"true":"false",onclick:()=>{a(l),n(l)}},c)));return a(i),st("div",{class:"field"},st("span",{class:"name"},t),r)}toggle(t,e,i){return st("label",{class:"toggle"},st("input",{type:"checkbox",checked:e,onchange:n=>i(n.target.checked)}),st("span",{},t))}form(){let t={...Sr(),seed:Math.random().toString(36).slice(2,9),name:Sc(),size:"medium"},e=st("input",{type:"text",value:t.name,maxLength:40,required:!0,"aria-label":"Name"}),i=st("input",{type:"text",value:t.seed,maxLength:60,"aria-label":"Seed"}),n=st("p",{class:"note"}),r=st("div",{class:"sizes",role:"radiogroup","aria-label":"Size"}),a=()=>{r.replaceChildren(...Ds.map((l,c)=>st("button",{type:"button",role:"radio","aria-checked":l.id===t.size?"true":"false",onclick:()=>{t.size=l.id,a()}},st("b",{style:`--k:${14+c*4}px`}),st("span",{},l.name),st("small",{},qf(l.side))))),n.textContent=pn(t.size).note};a();let o=st("form",{onsubmit:l=>{if(l.preventDefault(),!e.value.trim()){e.focus();return}t.name=e.value,t.seed=i.value.trim()||"cardboard",this.closeModal(),this.app.sound.start(),this.app.create(t)}},st("div",{class:"two"},st("label",{class:"field"},st("span",{class:"name"},"Name"),st("span",{class:"with"},e,wi("dice","Another name",()=>{e.value=Sc()},{type:"button"}))),st("label",{class:"field"},st("span",{class:"name"},"Seed"),st("span",{class:"with"},i,wi("dice","Another seed",()=>{i.value=Math.random().toString(36).slice(2,9)},{type:"button"})))),st("div",{class:"field"},st("span",{class:"name"},"Size"),r,n),st("div",{class:"two"},this.slider("Land",t.land,.2,.9,.01,l=>{t.land=l},["Ocean","Continent"]),this.slider("Mountains",t.mountains,0,1,.01,l=>{t.mountains=l},["Plains","Peaks"]),this.slider("Warmth",t.heat,-.8,.8,.01,l=>{t.heat=l},["Frozen","Tropical"]),this.slider("Rain",t.rain,-.8,.8,.01,l=>{t.rain=l},["Dry","Wet"]),this.slider("Strangeness",t.strange,0,1,.01,l=>{t.strange=l},["Earthly","Otherworldly"])),st("div",{class:"end"},st("button",{class:"main",type:"submit"},"Open the box")));this.dialog("wide","New box",o)}renameBox(t){let e=st("input",{type:"text",value:this.app.slots[t].data.name,maxLength:40,"aria-label":"Name"});this.dialog("small","Rename box",st("form",{onsubmit:i=>{i.preventDefault(),e.value.trim()&&this.app.rename(t,e.value)}},st("label",{class:"field"},st("span",{class:"name"},"Name"),e),st("div",{class:"end"},st("button",{class:"main",type:"submit"},"Rename")))),e.select()}confirmRemove(t){let e=this.app.slots[t].data;this.dialog("small","Throw away this box?",st("p",{},`The world inside \u201C${e.name}\u201D will be gone for good. Export it first if you may want it back.`),st("div",{class:"end"},st("button",{onclick:()=>this.closeModal()},"Keep it"),st("button",{class:"main bad",onclick:()=>{this.closeModal(),this.app.remove(t)}},"Throw away")))}settings(){this.lamp&&!this.lamp.hidden&&this.lampPanel();let t=this.app,e=t.settings,i=r=>a=>{e[r]=a,t.applySettings(),this.stats(!0)},n=[["Move","Drag, W A S D"],["Zoom","Wheel, pinch, + \u2212"],["Turn and tilt","Right drag, two-finger twist, Q E R F"],["Tools","1 to 9, 0"],["Brush size","[ ], Ctrl + wheel"],["Undo","Z"],["Hide the panels","H"],["Stop the clock","P"]];this.dialog("wide","Settings",st("div",{class:"cols"},st("div",{},this.choice("Quality",[["low","Low"],["medium","Medium"],["high","High"]],e.quality,i("quality")),this.choice("Pixels",[["fine","Fine"],["normal","Normal"],["chunky","Chunky"]],e.pixels,i("pixels")),this.toggle("Lower the resolution when the game slows down",e.auto,i("auto")),this.toggle("Shadows",e.shadows,i("shadows")),this.toggle("Reverse the tilt direction",e.invert,i("invert")),this.toggle("Show performance numbers",e.stats,i("stats")),this.slider("Sound",e.volume,0,1,.01,i("volume")),this.slider("Camera speed",e.speed,.4,1.6,.05,i("speed"),["Slow","Fast"]),this.fullButton()),st("div",{},st("h3",{},"Controls"),st("dl",{class:"keys"},...n.flatMap(([r,a])=>[st("dt",{},r),st("dd",{},a)])))),t.mode==="play"?st("div",{class:"end"},st("button",{class:"main",onclick:()=>{this.closeModal(),t.close()}},"Save and close the box")):null)}play(){let t=this.app;this.closeModal(),this.hidden=!1,this.layer.className="layer play",this.time=st("span",{class:"hour"}),this.bulb=st("i",{class:"bulb"}),this.dial=st("button",{class:"clock","aria-label":"Bulb and time of day","aria-expanded":"false",onclick:()=>this.lampPanel()},this.bulb,this.time),this.lamp=st("div",{class:"lamp",hidden:!0}),this.toolsBar=st("div",{class:"tools",role:"toolbar","aria-label":"Tools"},...kc.map((r,a)=>st("button",{"data-tool":r.id,title:`${r.name} (${(a+1)%10})`,"aria-pressed":"false",onclick:()=>this.pickTool(a+1),html:`${Bs[r.id]}<span>${r.name}</span>`}))),this.panel=st("div",{class:"panel",hidden:!0});let e=(r,a,o)=>{let l,c=()=>{o(),l=setTimeout(c,40)},h=()=>clearTimeout(l);return wi(r,a,null,{onpointerdown:u=>{u.preventDefault(),h(),c()},onpointerup:h,onpointerleave:h,onpointercancel:h})},i=t.god,n=st("div",{class:"side"},e("plus","Zoom in",()=>i.zoom(.94)),e("minus","Zoom out",()=>i.zoom(1.064)),e("tiltup","Tilt to the horizon",()=>i.turn(0,-.03)),e("tiltdown","Tilt down",()=>i.turn(0,.03)),wi("home","See the whole box",()=>t.goHome()));this.layer.replaceChildren(st("div",{class:"top"},st("button",{class:"back",onclick:()=>t.close(),html:`${Bs.box}<span></span>`,"aria-label":"Save and close the box",title:"Save and close the box"}),st("div",{class:"mid"},this.dial,this.lamp),st("nav",{},wi("eye","Hide the panels",()=>this.hide()),wi("full","Fullscreen",()=>this.full()),wi("gear","Settings",()=>this.settings()))),n,st("div",{class:"dock"},this.panel,st("div",{class:"bar"},this.toolsBar,wi("undo","Undo (Z)",()=>{t.tools.undo()||this.toast("Nothing left to undo.")},{class:"icon undo"})))),this.layer.querySelector(".back span").textContent=t.box.name,this.pickTool(1),this.stats()}hide(){this.hidden=!this.hidden,this.layer.classList.toggle("gone",this.hidden),this.hidden?(this.toast("Panels hidden. Tap here or press H to bring them back.",4e3),this.note.onclick=()=>{this.hidden&&this.hide()},this.note.classList.add("tap"),this.show=st("button",{class:"icon unhide","aria-label":"Show the panels",html:Bs.eye,onclick:()=>this.hide()}),this.root.append(this.show)):(this.show.remove(),this.note.classList.remove("tap","on"))}pickTool(t){let e=kc[(t+9)%10],i=this.app,n=i.tools;if(n.down)return;n.id=e.id,this.lamp.hidden||this.lampPanel();for(let a of this.toolsBar.children){let o=a.dataset.tool===e.id;a.setAttribute("aria-pressed",o?"true":"false"),o&&a.scrollIntoView({block:"nearest",inline:"nearest"})}if(this.panel.hidden=e.id==="hand",e.id==="hand")return;this.size=this.slider("Size",n.size,.05,1,.01,a=>{n.size=a});let r=[this.size];if(e.id!=="biome"&&e.id!=="dig"&&r.push(this.slider("Strength",n.strength,.1,1,.01,a=>{n.strength=a})),e.id==="biome"){let a=st("div",{class:"swatches",role:"radiogroup","aria-label":"Biome"}),o=st("b",{}),l=()=>{o.textContent=ai[n.biome].name,a.replaceChildren(...ai.map((c,h)=>h?st("button",{role:"radio","aria-checked":h===n.biome?"true":"false","aria-label":c.name,title:c.name,style:`--a:rgb(${c.tones[0]});--b:rgb(${c.tones[1]});--c:rgb(${c.trees.length?c.tones[2]:c.side})`,onclick:()=>{n.biome=h,l()}}):null).filter(Boolean))};l(),r.unshift(st("div",{class:"field biomes"},o,a))}e.id==="forest"&&r.unshift(this.choice("Trees",[[!1,"Plant"],[!0,"Clear"]],n.clear,a=>{n.clear=a})),this.panel.replaceChildren(st("p",{class:"hint"},e.hint),...r)}setSize(t){let e=this.app.tools;e.size=Pt(t,.05,1),this.size&&!this.panel.hidden&&(this.size.input.value=e.size,this.size.show(e.size))}setCycle(t){this.app.cycle=t,this.lamp.hidden?this.toast(t?"The day moves on.":"The bulb holds still.",1800):this.lampPanel(!0)}lampPanel(t){let e=this.app;t||(this.lamp.hidden=!this.lamp.hidden);let i=!this.lamp.hidden;this.dial.setAttribute("aria-expanded",i?"true":"false"),this.layer.classList.toggle("lit",i),i&&(t||this.note.classList.remove("on"),this.hourS=this.slider("Hour",e.time,0,23.99,.05,n=>{e.time=n},["Midnight","Midnight"]),this.lamp.replaceChildren(this.hourS,this.slider("Brightness",e.bright,.3,1.8,.02,n=>{e.bright=n},["Dim","Blazing"]),this.toggle("Day and night pass (24 minutes a day)",e.cycle,n=>{e.cycle=n})))}frame(){let t=this.app,e=bc(t.time);if(e!==this.was){this.was=e,this.time.textContent=e;let i=t.time>5.5&&t.time<19;this.bulb.classList.toggle("on",i),!this.lamp.hidden&&document.activeElement!==this.hourS.input&&(this.hourS.input.value=t.time)}}stats(){let t=this.app;if(this.perf.hidden=!t.settings.stats,this.perf.hidden)return;let e=performance.memory,i=t.gfx;this.perf.textContent=`${(t.fps||0).toFixed(0)} fps  ${t.settings.quality}
script ${(t.cpu||0).toFixed(1)} ms
${i.w}x${i.h} px${i.px}
draws ${t.calls||0}  tris ${((t.tris||0)/1e3).toFixed(0)}k
tiles ${t.terrain.nodes.size}  queue ${t.terrain.waiting||0}
workers ${t.pool.inline?"off":t.pool.units.length}${e?`
heap ${(e.usedJSHeapSize/1048576).toFixed(0)} MB`:""}`}};var ts=Math.PI/4,Cn=s=>new Promise(t=>setTimeout(t,s)),Kx=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"box",Gc=class{constructor(){this.settings=Vf(),this.gfx=new Ro(document.getElementById("view")),this.q={...Zo[this.settings.quality]},this.pool=new Fo(Pt((navigator.hardwareConcurrency||4)-1,1,this.q.workers),t=>this.message(t)),this.terrain=new Oo(this.pool,this.q),this.pool.onRestart=()=>{this.genJob?this.pool.units[0].send(this.genJob):this.terrain.resend()},this.roomU=Nf(),this.root=new Oe,this.root.matrixAutoUpdate=!1,this.shellGroup=new Oe,this.root.add(this.shellGroup),this.room=Df(this.roomU),this.root.add(this.room),this.slots=[];for(let t=0;t<3;t++){let e=new Oe;e.position.x=Fc(t),e.rotation.y=-ts;let i=new zo(this.roomU),n=Uf(this.roomU),r=new Ho(this.roomU);e.add(i.group,n,r.group),this.shellGroup.add(e),this.slots.push({g:e,box:i,mark:n,prev:r,open:0,want:0,data:null})}this.god=new Vo(this.gfx.cam),this.tools=new Wo(this),this.clouds=new Po,this.sound=new Ko(this.settings.volume),this.store=new Xo,this.mode="boot",this.sel=1,this.fs=1,this.yaw=0,this.time=9,this.cycle=!0,this.bright=1,this.world=null,this.menuD=3,this.times=[],this.dirty=!1,this.fadeIn=0,this.ui=new Jo(this),this.input=new qo(this,this.gfx.canvas),this.applySettings(),window.addEventListener("resize",()=>{this.gfx.resize()}),document.addEventListener("visibilitychange",()=>{this.sound.pause(document.hidden),document.hidden&&this.mode==="play"&&this.save(!1).catch(()=>{}),this.last=0}),window.addEventListener("pagehide",()=>{this.mode==="play"&&this.save(!1).catch(()=>{})})}async start(){await this.store.open();let t=await this.store.all();t.forEach((i,n)=>{this.slots[n].data=i,this._dress(n)});let e=t.map((i,n)=>[i?i.played:0,n]).sort((i,n)=>n[0]-i[0])[0];this.sel=e[0]?e[1]:1,this.fs=this.sel,this.mode="menu",this.ui.menu(),this.store.lasting||this.ui.toast("This browser blocks storage here. Boxes will be lost when you leave.",9e3),requestAnimationFrame(i=>this.loop(i))}_dress(t){let e=this.slots[t],i=e.data;e.prev.dispose(),e.box.group.visible=!!i||e.temp,e.mark.visible=!i,e.want=i?1:0,i&&(e.open=1,i.preview&&e.prev.show(i.preview))}applySettings(){let t=this.settings;Object.assign(this.q,Zo[t.quality]);let e=this.q.lines*zc[t.pixels];this.gfx.lines=e,t.auto||(this.gfx.scaleDown=1),this.gfx.resize();let i=t.shadows?this.q.shadow:0;this.gfx.shadowSize!==i&&this.gfx.setShadow(i),Jt.uGrass.value=this.q.grassFar,this.sound.setVolume(t.volume),this.terrain.sig=-1,Wf(t)}select(t){if(this.mode!=="menu")return;let e=Pt(t,0,2);e!==this.sel&&(this.sel=e,this.sound.play("click"),this.ui.menu())}menuDrag(t){this.yaw=Pt((this.yaw||0)-t*.004,-.55,.55)}menuTap(t){this.mode==="menu"&&(t<-.62?this.select(this.sel-1):t>.62&&this.select(this.sel+1))}async create(t){let e=this.sel,i=this.slots[e];if(this.mode!=="menu"||i.data)return;let n=Yo({name:t.name,params:t,time:8.5,created:Date.now(),played:Date.now(),gen:Ac});this.mode="gen",this.ui.busy("Unfolding the box"),i.temp=!0,i.box.group.visible=!0,i.mark.visible=!1,i.open=0,this.time=8.5,this.cycle=!0,this.bright=1,await Cn(450),i.want=1,this.sound.play("flaps"),this.stages=[];let r=this._generate(n.params,!0);await Cn(900),this.sound.play("lamp"),i.lit=!0;let a={land:"Raising the land",erode:"Letting the rivers cut",done:"Growing the forests"},o=!1;for(r.then(()=>{o=!0},()=>{o=!0});!o||this.stages.length;){let c=this.stages.shift();if(!c){await Cn(60);continue}this.ui.busy(a[c.name]||"Forming the world"),i.prev.show(c.preview,!0),this.sound.play("earth",1),await Cn(820)}let l;try{l=await r}catch(c){this._fail(e,c);return}n.edits=new ji().serialize(),await this._enter(e,n,l,!0)}_fail(t,e){console.error(e);let i=this.slots[t];i.temp=!1,i.lit=!1,this.terrain.clear(),this.world=null,this._dress(t),this.mode="menu",this.ui.menu(),this.ui.toast("The box could not be opened. Try a smaller size.",7e3)}_generate(t){this.epochGen=(this.epochGen||0)+1;let e=this.epochGen;return new Promise((i,n)=>{this.genDone={ok:i,no:n,e},this.genJob={t:"gen",params:t,size:pn(t.size),epoch:e},this.pool.units[0].send(this.genJob)})}message(t){if(t.t==="tile")this.terrain.receive(t);else if(t.t==="stage")this.genDone&&t.epoch===this.genDone.e&&this.stages&&this.stages.push(t);else if(t.t==="macro")this.genDone&&t.epoch===this.genDone.e&&(this.genJob=null,this.genDone.ok(t.macro));else if(t.t==="preview")this.previewDone&&this.previewDone(t.preview);else if(t.t==="error"){if(console.error(t.message),this.genJob)this.genJob=null,this.genDone.no(new Error(t.message));else if(t.key){let e=this.terrain.nodes.get(t.key);e&&(e.pending=!1)}}}async open(t=this.sel){let e=this.slots[t];if(!(this.mode!=="menu"||!e.data)){this.mode="gen",this.ui.busy("Looking inside"),this.sound.play("lamp"),this.stages=null;try{let i=await this._generate(e.data.params);await this._enter(t,e.data,i,!1)}catch(i){this._fail(t,i)}}}async _enter(t,e,i,n){this.box={...e};let r=this.world=new Os(i,ji.parse(e.edits)),a=this.slots[t];this.slot=t,this.time=e.time,this.cycle=e.cycle,this.bright=e.bright,this.god.setWorld(r),this.tools.id="hand",this.tools.areas=[];let o=this.god.home();this.god.set({x:0,z:0,D:o,yaw:ts+this.yaw,pitch:.7},!0),this.terrain.setWorld(r),this.clouds.setWorld(r),this.warm=!0;let l=performance.now();for(await Cn(80);performance.now()-l<9e3&&!(this.terrain.ready&&performance.now()-l>350);)await Cn(50);this.warm=!1,a.temp=!1,a.lit=!1,a.prev.group.visible=!1,this.mode="play",this.ui.play(),this.shadowKick=!0,this.lastSave=performance.now(),n?(this.god.set({D:o*.9}),await this.save(!0).catch(()=>this.ui.toast("This world could not be saved. Storage may be full.",8e3)),a.data=this.box,this.ui.toast(this.ui.root.classList.contains("touch")?"One finger moves, two fingers zoom and turn. Pick a tool to shape the land.":"Drag to move, scroll to zoom, right-drag to turn. Pick a tool to shape the land.",7e3)):(await Cn(250),this.god.set(e.cam))}changed(){this.dirty=!0}_preview(){return new Promise(t=>{let e=setTimeout(()=>t(null),4e3);this.previewDone=n=>{clearTimeout(e),this.previewDone=null,t(n)},this.pool.units[0].send({t:"preview"})})}async save(t){if(!this.world||!this.box)return;let e=this.god.goal,i=performance.now(),n=this.box;if(n.minutes+=Math.min(10,(i-(this.lastSave||i))/6e4),this.lastSave=i,Object.assign(n,{time:this.time,cycle:this.cycle,bright:this.bright,cam:{...e},played:Date.now(),edits:this.world.edits.serialize()}),t){let r=await this._preview();r&&(n.preview=r)}this.dirty=!1,await this.store.put(this.slot,{...n})}async close(){if(this.mode!=="play")return;this.tools.end(),this.mode="leave",this.ui.busy("Closing the box"),this.god.set({x:0,z:0,D:this.god.home(),pitch:.7,yaw:ts+Math.round((this.god.goal.yaw-ts)/(2*Math.PI))*2*Math.PI}),Jt.uBrush.value.w=0;let t=!0,e=Cn(1100);try{await this.save(!0)}catch{t=!1}await e;let i=this.slots[this.slot];i.data={...this.box},this._dress(this.slot),i.prev.group.visible=!0,this.yaw=0,this.terrain.clear(),this.world=null,this.mode="menu",this.ui.menu(),t||this.ui.toast("Saving failed. Storage may be full; export the box to keep it.",9e3)}async rename(t,e){let i=this.slots[t].data;i&&(i.name=Yo({...i,name:e}).name,await this.store.put(t,i),this.box&&this.mode==="play"&&(this.box.name=i.name),this.ui.menu())}async remove(t){this.slots[t].data=null,await this.store.remove(t),this._dress(t),this.sound.play("flaps"),this.ui.menu()}async exportBox(t){try{let e=this.slots[t].data,i=await kf(e),n=document.createElement("a");n.href=URL.createObjectURL(new Blob([i],{type:"application/octet-stream"})),n.download=`${Kx(e.name)}.mbu`,document.body.append(n),n.click(),n.remove(),setTimeout(()=>URL.revokeObjectURL(n.href),2e4),this.ui.toast(`Exported ${n.download}`)}catch{this.ui.toast("The export failed.")}}async importBox(t,e){try{let i=await zf(await e.arrayBuffer());ji.parse(i.edits),i.played=Date.now(),await this.store.put(t,i).catch(()=>{throw new Error("No storage left for this box. Throw another one away or free some space.")}),this.slots[t].data=i,this._dress(t),this.ui.menu(),this.sound.play("flaps"),this.ui.toast(`\u201C${i.name}\u201D is on the table.`)}catch(i){this.ui.toast(/box/.test(i.message)?i.message:"This box file is damaged.",6e3)}}goHome(){this.god.set({x:0,z:0,D:this.god.home()*.9,pitch:.7})}loop(t){if(requestAnimationFrame(n=>this.loop(n)),document.hidden)return;let e=this.last?(t-this.last)/1e3:.016;this.last=t;let i=performance.now();this.tick(Math.min(e,.1)),this.cpu=(this.cpu||0)*.93+(performance.now()-i)*.07,this._pace(e*1e3)}_pace(t){if(!(t>0&&t<500)||(this.times.push(t),this.times.length<45))return;let e=this.times.reduce((i,n)=>i+n,0)/this.times.length;if(this.fps=1e3/e,this.times.length=0,this.settings.auto&&this.mode==="play"){let i=this.gfx,n=i.scaleDown;e>40?i.scaleDown=Math.min(1.9,n*1.18):e<21&&n>1&&(i.scaleDown=Math.max(1,n/1.1)),i.scaleDown!==n&&i.resize()}this.ui.stats()}tick(t){Jt.uTime.value=(Jt.uTime.value+t)%3600;let e=this.mode==="play"||this.mode==="leave",i=e?this.world.m.side:1;this.mode==="play"&&(this.cycle&&(this.time=(this.time+t/60)%24),this.input.update(t),this.tools.update(t));let n=e?this.slot:this.sel;this.fs+=(n-this.fs)*(e?1:1-Math.exp(-t*7)),Math.abs(n-this.fs)<1e-4&&(this.fs=n),!e&&!this.input.pts.size&&(this.yaw*=Math.exp(-t*1.4));let r;e?(this.god.update(t),r=this.god.cur.yaw):r=this._menuCam(t);let a=e?this.god.inside:0,o=ts;this.root.matrix.makeScale(i,i,i).multiply(new ve().makeRotationY(o)).multiply(new ve().makeTranslation(-Fc(this.fs),0,0)),this.root.matrixWorldNeedsUpdate=!0;let l=this.roomU;l.uUnit.value=i;let c=null;this.slots.forEach((u,f)=>{let m=e&&f===this.slot,g=m||this.mode==="gen"&&f===this.sel,x=g?this.time:u.data?u.data.time:0,d=g?!u.temp||u.lit:!!u.data,p=cf(d?x:0,g?this.bright:u.data?u.data.bright:1);if(u.level=(u.level||0)+((d?1:0)-(u.level||0))*(1-Math.exp(-t*9)),!d||u.level<.98)for(let S of["sun","glow","glass"])p[S]=p[S].map(A=>A*u.level);if(!e&&u.data){let S=Math.max(.35,p.on);p.on<.35&&(p.on=S,p.ember=1,p.glass=[.42,.2,.08],p.glow=[.2,.09,.035],p.sun=[.62,.3,.13])}u.open+=Pt(u.want-u.open,-t*.75,t*.62);let y=m?r:r+0;u.box.shape(u.open,y,m?Ue(1,0,a):1),u.box.light(p,m?1-a:u.open>.6?.9:0,m?Ue(1,.9,a):1),u.prev.update(t),u.box.group.visible=!!u.data||!!u.temp||m,u.box.lamp.visible=!(m&&this.god.cur.pitch>1.05&&this.god.cur.D>i*.75),u.box.cone.visible=u.box.cone.visible&&u.box.lamp.visible;let v=u.box.bulbPos.clone().applyAxisAngle(new z(0,1,0),-ts).add(u.g.position).applyMatrix4(this.root.matrix);l.uLamp.value[f].set(v.x,v.y,v.z,1),l.uLampCol.value[f].set(...p.sun).multiplyScalar(m?1.25:1.35),m&&(c=p,Jt.uBulb.value.copy(v))});for(let u of this.slots)u.box.group.visible=!0,u.box.shell.visible=!!u.data||!!u.temp||e&&u===this.slots[this.slot],u.box.cone.visible=u.box.cone.visible&&u.box.shell.visible;let h=this.gfx;this.room.visible=a<.98,this.slots.forEach((u,f)=>{u.g.visible=!(e&&f!==this.slot&&a>.7)}),l.uRoomFog.value=a*Ue(.62,1,Ht(1e3,8e3,i)),e?this._drawWorld(t,c,a,i):(h.skyU.uInside.value=0,h.skyU.uNight.value=0,Jt.uGlow.value.set(0,0,0),this.warm&&this._menuWarm(t),h.r.info.reset(),h.postU.uVig.value=.75,h.frame(u=>{h.r.render(this.root,u)})),this.sound.update({inside:a,day:e?c.on:.4,sea:this.near?this.near.sea:0,green:this.near?this.near.green:0,high:this.near?this.near.high:0,cold:this.near?this.near.cold:0}),e&&this.ui.frame(),this.mode==="play"&&performance.now()-this.lastSave>6e4&&!this.tools.down&&this.save(!1).catch(()=>this.ui.toast("Autosave failed. Storage may be full.",6e3))}_menuCam(t){let e=this.gfx.cam,i=this.mode==="menu",n=window.innerWidth,r=window.innerHeight,a=i&&document.querySelector(".label"),o=a?a.getBoundingClientRect():null,l=o&&o.left>n*.45,c=o&&!l?Math.max(.42,(o.top+14)/r):1,h=o&&l?Math.max(.5,o.left/n):1;this.shift=this.shift||[0,0];let u=1-Math.exp(-t*5);this.shift[0]+=(h-1-this.shift[0])*u,this.shift[1]+=(1-c-this.shift[1])*u;let f=Bc(e,h,Ue(1,c,.8)),m=ts+this.yaw,g=.7,x=.02;this.menuD+=(f-this.menuD)*u;let d=this.menuD,p=Math.cos(g);return e.position.set(Math.sin(m)*p*d,Math.sin(g)*d+x,Math.cos(m)*p*d),e.lookAt(0,x,0),e.near=.05,e.far=30,this._lens(e),m}_lens(t){t.updateProjectionMatrix();let e=t.projectionMatrix.elements;e[8]=-this.shift[0],e[9]=-this.shift[1],t.projectionMatrixInverse.copy(t.projectionMatrix).invert(),t.updateMatrixWorld()}_menuWarm(t){let e=this.gfx.cam,i=[e.position.clone(),e.quaternion.clone()];this.god.update(t),this.terrain.update(e,this.gfx.focal,t,0),e.position.copy(i[0]),e.quaternion.copy(i[1]),e.near=.05,e.far=30,this._lens(e)}_drawWorld(t,e,i,n){let r=this.gfx,a=this.god.cur,o=this.world,l=Jt.uVex.value,c=e.on,h=Ue(.62,1,i);Jt.uSun.value.set(...e.sun),Jt.uSky.value.set(...e.sky).multiplyScalar(h),Jt.uGnd.value.set(...e.gnd).multiplyScalar(h),c<.02&&(Jt.uSun.value.set(.1,.13,.23).multiplyScalar(1-c*50),Jt.uBulb.value.set(-n*1.4,n*1.5,n*.9)),Jt.uDetail.value=Ue(.35,1,1-Ht(120,900,a.D));let u=Math.max(Pt(n*.9,480,7e3),a.D*4.4);Jt.uFog.value.set(...e.hor.map(p=>p*1),1/u),Jt.uFogMax.value=.92*i,Jt.uGlow.value.set(...e.glow).multiplyScalar(.55);let f=r.skyU;f.uZen.value.set(...e.zen),f.uHor.value.set(...e.hor),f.uInside.value=i,f.uNight.value=e.night*(1-e.ember)*i;let m=this.slots[this.slot].box;c<.02&&(f.uInside.value=i);let g=a.D<150?this.q.vol:0;if(this.terrain.update(r.cam,r.focal,t,g),this.clouds.update(t,this.god,e,this.q),this.input.hover&&this.tools.id!=="hand"&&(this.input.mode===""||this.input.mode==="tool")&&!this.ui.modal){let p=this.input.pick(...this.input.hover);this.tools.ring(p),this.tools.down&&p&&this.tools.move(p)}else this.tools.ring(null);let x=Pt(a.D*.8,42,n*.72),d=o.m.relief*l;if(r.r.info.reset(),r.shadows(this.god.target,x,-d*.2,Math.min(d*1.3,x*1.2+d*.4),p=>this.terrain.shadowPass(r.r,p,this.god.target,x),this.shadowKick?0:this.q.every),this.shadowKick=!1,this.shadowCalls=r.r.info.render.calls,r.postU.uVig.value=Ue(.7,.35,i),r.frame(p=>{r.r.render(this.root,p),this.terrain.render(r.r,p),r.r.render(this.clouds.mesh,p)}),this.calls=r.r.info.render.calls,this.tris=r.r.info.render.triangles,(this.senseAt=(this.senseAt||0)-t)<0){this.senseAt=.5;let p=o.sample(a.x,a.z,4),y=ai[o.landBiome(a.x,a.z,4)],v=0;for(let A=0;A<8;A++){let b=o.sample(a.x+Math.cos(A*.785)*(20+a.D*.3),a.z+Math.sin(A*.785)*(20+a.D*.3),4);b.water>b.h&&(v+=.125)}let S=1-Ht(60,700,this.god.alt);this.near={sea:v*S,green:Math.min(1,y.density*1.2+y.grass*.3)*S,high:Ht(20,400,this.god.alt)*.6+Ht(.3,.9,p.h/o.m.relief)*.4,cold:o.m.T[p.mi]<-30?1:0}}}},Xf=s=>{console.error(s);let t=document.createElement("div");t.className="fatal",t.textContent="This browser cannot draw the game. It needs WebGL 2; try an up-to-date Chrome, Firefox, Edge or Safari.",document.body.append(t)};try{let s=new Gc;window.__mbu=s,s.start().catch(Xf)}catch(s){Xf(s)}})();
