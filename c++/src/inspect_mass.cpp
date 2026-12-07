#include "bete/inspect.hpp"
#include "bete/lines.hpp"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <limits>
#include <numeric>
#include <stdexcept>
#include <unordered_map>
#include <utility>

namespace bete::inspect {
namespace {
constexpr double PX = 1.0;
constexpr double PI = 3.141592653589793238462643383279502884;
constexpr double DEG = 180.0 / PI;
double clamp(double x,double lo,double hi){return std::max(lo,std::min(hi,x));}
constexpr int CARDINAL[4][2] = {{1,0},{-1,0},{0,1},{0,-1}};
constexpr int NEIGHBORS8[8][2] = {
    {1,0},{-1,0},{0,1},{0,-1},{1,1},{1,-1},{-1,1},{-1,-1}
};

double clamp01(double x) { return std::max(0.0,std::min(1.0,x)); }
double percentile(std::vector<double> v,double p) {
    if(v.empty())return 0.0;
    std::sort(v.begin(),v.end());
    const double pos=std::max(0.0,std::min(static_cast<double>(v.size()-1),p*(v.size()-1)));
    return v[static_cast<std::size_t>(std::floor(pos+0.5))];
}
double median(std::vector<double> v) {
    if(v.empty())return 0.0;
    std::sort(v.begin(),v.end());
    const auto m=v.size()/2;
    return v.size()%2?v[m]:0.5*(v[m-1]+v[m]);
}
double segment_distance(double px,double py,const Point2& a,const Point2& b) {
    const double dx=b.x-a.x,dy=b.y-a.y,l2=dx*dx+dy*dy;
    const double t=l2>0?std::max(0.0,std::min(1.0,((px-a.x)*dx+(py-a.y)*dy)/l2)):0.0;
    return std::hypot(px-a.x-t*dx,py-a.y-t*dy);
}
std::vector<Point2> hull(std::vector<Point2> p) {
    if(p.size()<3)return p;
    std::sort(p.begin(),p.end(),[](const Point2&a,const Point2&b){return a.x==b.x?a.y<b.y:a.x<b.x;});
    p.erase(std::unique(p.begin(),p.end(),[](const Point2&a,const Point2&b){return a.x==b.x&&a.y==b.y;}),p.end());
    if(p.size()<3)return p;
    const auto cr=[](const Point2&o,const Point2&a,const Point2&b){
        return (a.x-o.x)*(b.y-o.y)-(a.y-o.y)*(b.x-o.x);
    };
    std::vector<Point2> lo,hi;
    for(const auto&q:p){while(lo.size()>=2&&cr(lo[lo.size()-2],lo.back(),q)<=0)lo.pop_back();lo.push_back(q);}
    for(auto it=p.rbegin();it!=p.rend();++it){while(hi.size()>=2&&cr(hi[hi.size()-2],hi.back(),*it)<=0)hi.pop_back();hi.push_back(*it);}
    lo.pop_back();hi.pop_back();lo.insert(lo.end(),hi.begin(),hi.end());return lo;
}
bool inside_hull(const std::vector<Point2>& h,double x,double y) {
    if(h.size()<3)return false;
    for(std::size_t i=0;i<h.size();++i){
        const auto&a=h[i];const auto&b=h[(i+1)%h.size()];
        if((b.x-a.x)*(y-a.y)-(b.y-a.y)*(x-a.x)<-1e-9)return false;
    }
    return true;
}
double hull_area(const std::vector<std::size_t>& pix,int width) {
    if(pix.size()<3)return static_cast<double>(pix.size());
    std::vector<Point2> p;p.reserve(pix.size());
    for(auto i:pix)p.push_back({static_cast<double>(i%static_cast<std::size_t>(width)),
                               static_cast<double>(i/static_cast<std::size_t>(width))});
    const auto h=hull(std::move(p));if(h.size()<3)return static_cast<double>(pix.size());
    double area2=0,per=0;
    for(std::size_t i=0;i<h.size();++i){
        const auto&a=h[i];const auto&b=h[(i+1)%h.size()];
        area2+=a.x*b.y-b.x*a.y;per+=std::hypot(b.x-a.x,b.y-a.y);
    }
    return std::abs(area2)*0.5+per*0.5+1.0;
}
struct MassPixels { std::vector<std::size_t> pixels,wall; };
struct Segment { Point2 a,b; double radius{0},thickness{0}; };

std::vector<std::size_t> add_enclosed(
    int width,int height,const lines::InkModel& model,const std::vector<float>& cov,
    const std::vector<std::size_t>& pix,const std::array<int,4>& box,
    std::vector<std::size_t>& wall,double cmax) {
    if(pix.size()<3)return pix;
    std::vector<Point2> p;p.reserve(pix.size());
    for(auto i:pix)p.push_back({static_cast<double>(i%static_cast<std::size_t>(width)),
                               static_cast<double>(i/static_cast<std::size_t>(width))});
    const auto h=hull(std::move(p));if(h.size()<3)return pix;
    int x0=width-1,y0=height-1,x1=0,y1=0;
    for(const auto&q:h){x0=std::min(x0,static_cast<int>(q.x));y0=std::min(y0,static_cast<int>(q.y));
                         x1=std::max(x1,static_cast<int>(q.x));y1=std::max(y1,static_cast<int>(q.y));}
    x0=std::max(x0,box[0]);y0=std::max(y0,box[1]);x1=std::min(x1,box[2]);y1=std::min(y1,box[3]);
    std::vector<std::uint8_t> own(static_cast<std::size_t>(width)*height,0);
    for(auto i:pix)own[i]=1;
    auto out=pix;
    for(int y=y0;y<=y1;++y)for(int x=x0;x<=x1;++x){
        const auto i=static_cast<std::size_t>(y)*width+x;
        if(cov[i]>0&&model.is_ink(x,y)&&inside_hull(h,x,y)&&!own[i]){out.push_back(i);own[i]=1;}
    }
    const int margin=static_cast<int>(std::ceil(cmax+PX));
    const int ex0=std::max(box[0],x0-margin),ey0=std::max(box[1],y0-margin);
    const int ex1=std::min(box[2],x1+margin),ey1=std::min(box[3],y1+margin);
    const auto d_hull=[&](double x,double y){
        if(inside_hull(h,x,y))return 0.0;
        double d=std::numeric_limits<double>::infinity();
        for(std::size_t k=0;k<h.size();++k)d=std::min(d,segment_distance(x,y,h[k],h[(k+1)%h.size()]));
        return d;
    };
    for(int y=ey0;y<=ey1;++y)for(int x=ex0;x<=ex1;++x){
        const auto i=static_cast<std::size_t>(y)*width+x;const double c=cov[i];
        if(c>0&&model.is_ink(x,y)&&!inside_hull(h,x,y)&&d_hull(x,y)<=c+PX)wall.push_back(i);
    }
    return out;
}

class DSU {
public:
    int add(double p){int i=static_cast<int>(parent.size());parent.push_back(i);peak.push_back(p);return i;}
    int find(int x){while(parent[x]!=x){parent[x]=parent[parent[x]];x=parent[x];}return x;}
    double top(int x){return peak[find(x)];}
    void join(int a,int b){a=find(a);b=find(b);if(a==b)return;parent[b]=a;peak[a]=std::max(peak[a],peak[b]);}
private:
    std::vector<int> parent;std::vector<double> peak;
};


bool faint_wall(int x,int y,int width,int height,const lines::InkModel& model,
                const std::vector<std::uint8_t>& own) {
    if(model.ink_at(x,y)<0.25)return false;
    for(const auto& d:NEIGHBORS8){
        const int nx=x+d[0],ny=y+d[1];
        if(nx>=0&&ny>=0&&nx<width&&ny<height&&own[static_cast<std::size_t>(ny)*width+nx])return true;
    }
    return false;
}

std::vector<MassPixels> split_at_waists(
    int width,int height,const lines::InkModel& model,
    const std::vector<std::size_t>& pix,const std::vector<std::size_t>& wall,
    double waist,double hollow_fraction) {
    if(pix.empty())return {};
    if(pix.size()<2)return {{pix,wall}};
    std::unordered_map<std::size_t,int> local;
    local.reserve(pix.size()*2);
    for(std::size_t i=0;i<pix.size();++i)local[pix[i]]=static_cast<int>(i);
    std::vector<std::uint8_t> own(static_cast<std::size_t>(width)*height,0),wall_mask(own.size(),0);
    for(auto i:pix)own[i]=1;
    for(auto i:wall)wall_mask[i]=1;

    const auto dist=[&](std::size_t i){
        return model.distance_to_paper(static_cast<int>(i%static_cast<std::size_t>(width)),
                                        static_cast<int>(i/static_cast<std::size_t>(width)));
    };
    std::vector<int> order(pix.size());std::iota(order.begin(),order.end(),0);
    std::sort(order.begin(),order.end(),[&](int a,int b){return dist(pix[a])>dist(pix[b]);});
    std::vector<int> labels(pix.size(),-1);DSU dsu;
    for(const int k:order){
        const auto i=pix[static_cast<std::size_t>(k)];
        const int x=static_cast<int>(i%static_cast<std::size_t>(width));
        const int y=static_cast<int>(i/static_cast<std::size_t>(width));
        std::vector<int> roots;int up=-1;double up_d=-std::numeric_limits<double>::infinity();
        for(const auto& offset:NEIGHBORS8){
            const int nx=x+offset[0],ny=y+offset[1];
            if(nx<0||ny<0||nx>=width||ny>=height)continue;
            const auto found=local.find(static_cast<std::size_t>(ny)*width+nx);
            if(found==local.end())continue;
            const int j=found->second;if(labels[static_cast<std::size_t>(j)]<0)continue;
            const int root=dsu.find(labels[static_cast<std::size_t>(j)]);
            if(std::find(roots.begin(),roots.end(),root)==roots.end())roots.push_back(root);
            const double nd=dist(pix[static_cast<std::size_t>(j)]);
            if(nd>up_d){up_d=nd;up=j;}
        }
        if(roots.empty()){labels[static_cast<std::size_t>(k)]=dsu.add(dist(i));continue;}
        int root0=dsu.find(labels[static_cast<std::size_t>(up)]);
        for(const int root:roots){
            const int other=dsu.find(root);
            if(other!=root0&&dist(i)>=waist*std::min(dsu.top(root0),dsu.top(other)))dsu.join(root0,other);
            root0=dsu.find(root0);
        }
        labels[static_cast<std::size_t>(k)]=dsu.find(root0);
    }

    int x0=width-1,y0=height-1,x1=0,y1=0;
    for(const auto i:pix){
        const int x=static_cast<int>(i%static_cast<std::size_t>(width));
        const int y=static_cast<int>(i/static_cast<std::size_t>(width));
        x0=std::min(x0,x);y0=std::min(y0,y);x1=std::max(x1,x);y1=std::max(y1,y);
    }
    x0=std::max(0,x0-1);y0=std::max(0,y0-1);
    x1=std::min(width-1,x1+1);y1=std::min(height-1,y1+1);
    const int bw=x1-x0+1,bh=y1-y0+1;
    std::vector<int> state(static_cast<std::size_t>(bw)*bh,0);
    const auto sidx=[&](int x,int y){return static_cast<std::size_t>(y-y0)*bw+(x-x0);};
    const auto is_wall=[&](int x,int y){
        if(x<0||y<0||x>=width||y>=height)return false;
        const auto i=static_cast<std::size_t>(y)*width+x;
        return own[i]||wall_mask[i]||faint_wall(x,y,width,height,model,own);
    };
    std::vector<std::size_t> queue;
    const auto seed=[&](int x,int y){
        if(is_wall(x,y))return;
        const auto j=sidx(x,y);if(state[j]==0){state[j]=1;queue.push_back(j);}
    };
    for(int x=x0;x<=x1;++x){seed(x,y0);seed(x,y1);}
    for(int y=y0;y<=y1;++y){seed(x0,y);seed(x1,y);}
    const auto flood=[&](int mark){
        while(!queue.empty()){
            const auto j=queue.back();queue.pop_back();
            const int x=static_cast<int>(j%bw)+x0,y=static_cast<int>(j/bw)+y0;
            for(const auto& d:CARDINAL){
                const int nx=x+d[0],ny=y+d[1];
                if(nx<x0||ny<y0||nx>x1||ny>y1||is_wall(nx,ny))continue;
                const auto k=sidx(nx,ny);
                if(state[k]==0){state[k]=mark;queue.push_back(k);}
            }
        }
    };
    flood(1);
    int hole_mark=2;
    for(int y=y0;y<=y1;++y)for(int x=x0;x<=x1;++x){
        const auto start=sidx(x,y);if(state[start]||is_wall(x,y))continue;
        state[start]=hole_mark;queue.push_back(start);flood(hole_mark);
        std::vector<int> roots;std::size_t hole_area=0;
        for(int yy=y0;yy<=y1;++yy)for(int xx=x0;xx<=x1;++xx){
            if(state[sidx(xx,yy)]!=hole_mark)continue;
            ++hole_area;
            for(const auto& d:NEIGHBORS8){
                const int nx=xx+d[0],ny=yy+d[1];
                if(nx<0||ny<0||nx>=width||ny>=height)continue;
                const auto it=local.find(static_cast<std::size_t>(ny)*width+nx);
                if(it==local.end())continue;
                const int label=labels[static_cast<std::size_t>(it->second)];
                if(label<0)continue;
                const int root=dsu.find(label);
                if(std::find(roots.begin(),roots.end(),root)==roots.end())roots.push_back(root);
            }
        }
        if(roots.size()>=2){
            std::size_t area=0;
            for(std::size_t i=0;i<pix.size();++i){
                const int root=dsu.find(labels[i]);
                if(std::find(roots.begin(),roots.end(),root)!=roots.end())++area;
            }
            if(static_cast<double>(hole_area)>=hollow_fraction*(area+hole_area)){
                const int root=dsu.find(roots.front());
                for(std::size_t i=1;i<roots.size();++i)dsu.join(root,roots[i]);
            }
        }
        ++hole_mark;
    }

    std::vector<MassPixels> groups;std::unordered_map<int,std::size_t> group_by_root;
    for(std::size_t i=0;i<pix.size();++i){
        const int root=dsu.find(labels[i]);
        auto it=group_by_root.find(root);
        if(it==group_by_root.end()){
            const auto id=groups.size();group_by_root[root]=id;
            groups.push_back({{},wall});it=group_by_root.find(root);
        }
        groups[it->second].pixels.push_back(pix[i]);
    }
    return groups;
}

std::optional<Mass> describe_mass(
    int width,int height,const lines::InkModel& model,
    const std::vector<float>& coverage,const MassPixels& component,
    const InspectOptions& options) {
    const auto& pix=component.pixels;
    if(pix.empty())return std::nullopt;
    const std::size_t count=static_cast<std::size_t>(width)*height;
    std::vector<std::uint8_t> own(count,0),wall_mask(count,0);
    for(const auto i:pix)own[i]=1;
    for(const auto i:component.wall)wall_mask[i]=1;

    double area=0,sx=0,sy=0,peak=0;
    int x0=width-1,y0=height-1,x1=0,y1=0;
    for(const auto i:pix){
        const int x=static_cast<int>(i%static_cast<std::size_t>(width));
        const int y=static_cast<int>(i/static_cast<std::size_t>(width));
        const double f=clamp01(model.ink_at(x,y));
        area+=f;sx+=f*x;sy+=f*y;peak=std::max(peak,model.distance_to_paper(x,y));
        x0=std::min(x0,x);y0=std::min(y0,y);x1=std::max(x1,x);y1=std::max(y1,y);
    }
    if(!(area>0))return std::nullopt;
    const double cx=sx/area,cy=sy/area;
    double cxx=0,cyy=0,cxy=0;
    for(const auto i:pix){
        const int x=static_cast<int>(i%static_cast<std::size_t>(width));
        const int y=static_cast<int>(i/static_cast<std::size_t>(width));
        const double f=clamp01(model.ink_at(x,y));
        cxx+=f*(x-cx)*(x-cx);cyy+=f*(y-cy)*(y-cy);cxy+=f*(x-cx)*(y-cy);
    }
    cxx=cxx/area+1.0/12.0;cyy=cyy/area+1.0/12.0;cxy/=area;
    const double tr=cxx+cyy,rt=std::hypot(cxx-cyy,2*cxy);
    const double l1=(tr+rt)*0.5,l2=std::max(0.0,(tr-rt)*0.5);
    const double moment_angle=std::fmod(-0.5*std::atan2(2*cxy,cxx-cyy)*DEG+180.0,180.0);
    const MomentEllipse moments{2*std::sqrt(std::max(0.0,l1)),2*std::sqrt(l2),moment_angle};
    if(2*moments.b<options.min_minor*PX)return std::nullopt;

    // Closed holes are the unfilled area unreachable from the local bounding-box border.
    const int bx0=std::max(0,x0-1),by0=std::max(0,y0-1);
    const int bx1=std::min(width-1,x1+1),by1=std::min(height-1,y1+1);
    const int bw=bx1-bx0+1,bh=by1-by0+1;
    std::vector<std::uint8_t> seen(static_cast<std::size_t>(bw)*bh,0);
    const auto bi=[&](int x,int y){return static_cast<std::size_t>(y-by0)*bw+(x-bx0);};
    const auto wall_at=[&](int x,int y){
        if(x<0||y<0||x>=width||y>=height)return false;
        const auto i=static_cast<std::size_t>(y)*width+x;
        return own[i]||wall_mask[i]||faint_wall(x,y,width,height,model,own);
    };
    std::vector<std::size_t> queue;
    const auto seed=[&](int x,int y){
        if(wall_at(x,y))return;
        const auto i=bi(x,y);if(!seen[i]){seen[i]=1;queue.push_back(i);}
    };
    for(int x=bx0;x<=bx1;++x){seed(x,by0);seed(x,by1);}
    for(int y=by0;y<=by1;++y){seed(bx0,y);seed(bx1,y);}
    while(!queue.empty()){
        const auto i=queue.back();queue.pop_back();
        const int x=static_cast<int>(i%bw)+bx0,y=static_cast<int>(i/bw)+by0;
        for(const auto& d:CARDINAL){
            const int nx=x+d[0],ny=y+d[1];
            if(nx<bx0||ny<by0||nx>bx1||ny>by1||wall_at(nx,ny))continue;
            const auto j=bi(nx,ny);if(!seen[j]){seen[j]=1;queue.push_back(j);}
        }
    }
    const auto outside=[&](int x,int y){
        if(x<bx0||y<by0||x>bx1||y>by1)return true;
        return seen[bi(x,y)]==1;
    };
    double hole_area=0;
    for(int y=by0;y<=by1;++y)for(int x=bx0;x<=bx1;++x){
        if(seen[bi(x,y)]||wall_at(x,y))continue;
        hole_area+=1.0-clamp01(model.ink_at(x,y));
    }

    // Sub-pixel exterior/interior boundaries at the half-ink crossing.
    std::vector<Point2> outer,inner;
    for(const auto i:pix){
        const int x=static_cast<int>(i%static_cast<std::size_t>(width));
        const int y=static_cast<int>(i/static_cast<std::size_t>(width));
        const double fi=model.ink_at(x,y);
        for(const auto& d:CARDINAL){
            const int nx=x+d[0],ny=y+d[1];
            if(nx<0||ny<0||nx>=width||ny>=height)continue;
            const auto j=static_cast<std::size_t>(ny)*width+nx;
            if(own[j]||model.is_ink(nx,ny)||wall_mask[j])continue;
            const double fb=model.ink_at(nx,ny);
            const double t=fi>fb?clamp((fi-0.5)/(fi-fb),0.0,1.0):0.5;
            const bool exterior=outside(nx,ny)||outside(nx+d[0],ny+d[1]);
            (exterior?outer:inner).push_back({x+d[0]*t,y+d[1]*t});
        }
    }
    const double half_diagonal=0.5*std::hypot(x1-x0+1,y1-y0+1)+PX;
    const auto sane=[&](const std::optional<EllipseFit>& e){
        return e&&e->cx>=x0-PX&&e->cx<=x1+PX&&e->cy>=y0-PX&&e->cy<=y1+PX&&
               e->a<=half_diagonal&&e->b>0;
    };
    std::optional<EllipseFit> ellipse,hole_ellipse;
    if(outer.size()>=6)ellipse=fit_ellipse(outer);
    if(!sane(ellipse))ellipse.reset();
    if(inner.size()>=6&&hole_area>0)hole_ellipse=fit_ellipse(inner);
    if(!sane(hole_ellipse))hole_ellipse.reset();

    const double fill=area/(area+hole_area);
    const double ecx=ellipse?ellipse->cx:cx,ecy=ellipse?ellipse->cy:cy;
    const double ea=ellipse?ellipse->a:moments.a,eb=ellipse?ellipse->b:moments.b;
    const double eangle=ellipse?ellipse->angle_degrees:moments.angle_degrees;
    const double theta=-eangle*PI/180.0,ct=std::cos(theta),st=std::sin(theta);
    double core_sum=0,core_n=0,rim_sum=0,rim_n=0;
    if(ea>0&&eb>0){
        for(double y=y0-1.0;y<=y1+1.0+1e-9;y+=0.5){
            for(double x=x0-1.0;x<=x1+1.0+1e-9;x+=0.5){
                const double u=((x-ecx)*ct+(y-ecy)*st)/ea;
                const double v=(-(x-ecx)*st+(y-ecy)*ct)/eb;
                const double rr=std::hypot(u,v);if(rr>1)continue;
                const int px=static_cast<int>(std::floor(x+0.5)),py=static_cast<int>(std::floor(y+0.5));
                if(px<0||py<0||px>=width||py>=height)continue;
                const auto i=static_cast<std::size_t>(py)*width+px;
                if(coverage[i]>0)continue;
                const double f=(own[i]||wall_mask[i])?clamp01(model.ink_at(x,y)):0.0;
                if(rr<=options.core_fraction){core_sum+=f;core_n+=1;}
                else if(rr>=options.rim_fraction){rim_sum+=f;rim_n+=1;}
            }
        }
    }
    std::optional<double> center_ratio;
    if(core_n>0&&rim_n>0&&rim_sum>0)center_ratio=(core_sum/core_n)/(rim_sum/rim_n);
    const double harea=hull_area(pix,width);
    const std::optional<double> solidity=harea>0
        ?std::optional<double>(std::min(1.0,static_cast<double>(pix.size())/harea)):std::nullopt;

    Mass out;
    out.x=cx;out.y=cy;out.area=area;out.inscribed=std::max(0.0,2.0*peak-PX);
    out.moments=moments;out.ellipse=ellipse;out.hole_ellipse=hole_ellipse;
    out.hole_area=hole_area;out.fill=fill;out.hollow=hole_area>=options.hollow_fraction*(area+hole_area);
    out.center_ratio=center_ratio;out.solidity=solidity;
    out.center_empty=center_ratio.has_value()&&*center_ratio<=options.center_empty;
    out.bbox={{x0,y0,x1,y1}};out.pixel_indices=pix;
    return out;
}

} // namespace

namespace {
struct RegionSearch {
    double x{0.0}, y{0.0}, radius{0.0};
    std::string exclude_line_id;
    std::vector<std::string> keep_line_ids;
    std::vector<Point2> path;
    bool corridor{false};

    bool contains(double px,double py) const {
        if(!corridor||path.size()<2){
            const double dx=px-x,dy=py-y;
            return dx*dx+dy*dy<=radius*radius;
        }
        for(std::size_t i=1;i<path.size();++i)
            if(segment_distance(px,py,path[i-1],path[i])<=radius)return true;
        return false;
    }
};
}

static std::vector<Mass> inspect_masses_impl(const image::GrayImage& grayscale,
                                             const std::vector<DetectedLine>& detected_lines,
                                             const InspectOptions& options,
                                             const RegionSearch* region) {
    if(!grayscale.valid())throw std::invalid_argument("inspect requires a valid grayscale image");
    if(!(options.waist>0.0&&options.waist<=1.0) ||
       !(options.hollow_fraction>=0.0&&options.hollow_fraction<=1.0) ||
       !(options.min_minor>=0.0) ||
       !(options.core_fraction>=0.0&&options.core_fraction<options.rim_fraction) ||
       !(options.rim_fraction<=1.0) ||
       !(options.center_empty>=0.0&&options.center_empty<=1.0))
        throw std::invalid_argument("invalid inspect options");
    const int width=grayscale.width,height=grayscale.height;
    const int polarity=options.polarity==-1?-1:1;
    double roi_x0=region?region->x-region->radius:0.0;
    double roi_y0=region?region->y-region->radius:0.0;
    double roi_x1=region?region->x+region->radius:static_cast<double>(width-1);
    double roi_y1=region?region->y+region->radius:static_cast<double>(height-1);
    if(region&&region->corridor&&!region->path.empty()){
        roi_x0=roi_y0=std::numeric_limits<double>::infinity();
        roi_x1=roi_y1=-std::numeric_limits<double>::infinity();
        for(const auto& point:region->path){
            roi_x0=std::min(roi_x0,point.x-region->radius);
            roi_y0=std::min(roi_y0,point.y-region->radius);
            roi_x1=std::max(roi_x1,point.x+region->radius);
            roi_y1=std::max(roi_y1,point.y+region->radius);
        }
    }
    const int scan_x0=region?std::max(0,static_cast<int>(std::floor(roi_x0))):0;
    const int scan_y0=region?std::max(0,static_cast<int>(std::floor(roi_y0))):0;
    const int scan_x1=region?std::min(width-1,static_cast<int>(std::ceil(roi_x1))):width-1;
    const int scan_y1=region?std::min(height-1,static_cast<int>(std::ceil(roi_y1))):height-1;
    const auto inside_region=[&](int x,int y){
        return !region||region->contains(x,y);
    };
    std::vector<double> thicknesses;
    for(const auto& line:detected_lines)if(line.thickness>0.0)thicknesses.push_back(line.thickness);
    const double p95=thicknesses.empty()?0.0:percentile(thicknesses,0.95);
    const int paper_tile=std::max({8,static_cast<int>(std::lround(0.04*std::min(width,height))),
                                  static_cast<int>(std::lround(2.5*p95))});
    lines::NoiseOptions noise_options;
    noise_options.polarity=polarity;
    noise_options.contrast=options.contrast;
    noise_options.tile=paper_tile;
    const double noise=lines::estimate_noise(grayscale,noise_options);
    const auto model_result=lines::build_ink_model(grayscale,noise,polarity,paper_tile,0.5);
    if(!model_result)return {};
    const auto& model=*model_result;

    std::vector<Segment> segments;
    for(const auto& line:detected_lines){
        const auto& p=line.points;if(p.size()<2)continue;
        bool classify_as_mass=false;
        if(region && line.id!=region->exclude_line_id){
            if(std::find(region->keep_line_ids.begin(),region->keep_line_ids.end(),line.id)!=region->keep_line_ids.end()){
                classify_as_mass=true;
            }else if(line.closed){
                double cx=0.0,cy=0.0;
                for(const auto& point:p){cx+=point.x;cy+=point.y;}
                cx/=p.size();cy/=p.size();
                classify_as_mass=region->contains(cx,cy);
            }else{
                const auto in_disc=[&](const Point2& q){
                    return region->contains(q.x,q.y);
                };
                double length=line.length;
                if(!(length>0.0)){
                    for(std::size_t k=1;k<p.size();++k)length+=std::hypot(p[k].x-p[k-1].x,p[k].y-p[k-1].y);
                }
                classify_as_mass=(in_disc(p.front())||in_disc(p.back()))&&length<=4.0*region->radius;
            }
        }
        if(classify_as_mass)continue;
        const double thickness=std::max(line.thickness,PX);
        const double radius=line.thickness*0.5+0.5*PX;
        for(std::size_t k=1;k<p.size();++k){
            if(k<line.gap_flags.size()&&line.gap_flags[k])continue;
            segments.push_back({p[k-1],p[k],radius,thickness});
        }
        if(line.closed&&p.size()>2)segments.push_back({p.back(),p.front(),radius,thickness});
    }
    std::vector<float> coverage(grayscale.pixels.size(),0.0f);
    double max_coverage=0.0;
    for(const auto& seg:segments){
        max_coverage=std::max(max_coverage,seg.thickness);
        const int x0=std::max(0,static_cast<int>(std::floor(std::min(seg.a.x,seg.b.x)-seg.radius)));
        const int y0=std::max(0,static_cast<int>(std::floor(std::min(seg.a.y,seg.b.y)-seg.radius)));
        const int x1=std::min(width-1,static_cast<int>(std::ceil(std::max(seg.a.x,seg.b.x)+seg.radius)));
        const int y1=std::min(height-1,static_cast<int>(std::ceil(std::max(seg.a.y,seg.b.y)+seg.radius)));
        for(int y=y0;y<=y1;++y)for(int x=x0;x<=x1;++x){
            const auto i=static_cast<std::size_t>(y)*width+x;
            if(coverage[i]<seg.thickness&&segment_distance(x,y,seg.a,seg.b)<=seg.radius)
                coverage[i]=static_cast<float>(seg.thickness);
        }
    }

    std::vector<int> component(grayscale.pixels.size(),-1);
    std::vector<float> budget(grayscale.pixels.size(),-1.0f);
    std::vector<Mass> output;
    std::vector<std::size_t> touched,component_pixels;
    struct Node{int x,y;float budget;};
    std::vector<Node> queue;
    int next_component=0;
    constexpr float diagonal=1.4142135623730951f;
    for(int y=scan_y0;y<=scan_y1;++y){
        for(int x=scan_x0;x<=scan_x1;++x){
            const auto start=static_cast<std::size_t>(y)*width+x;
            if(!inside_region(x,y)||component[start]>=0||!model.is_ink(x,y)||coverage[start]>0.0f)continue;
            const int id=next_component++;
            queue.clear();touched.clear();component_pixels.clear();
            component[start]=id;
            queue.push_back({x,y,std::numeric_limits<float>::infinity()});
            while(!queue.empty()){
                const Node node=queue.back();queue.pop_back();
                if(std::isinf(node.budget))
                    component_pixels.push_back(static_cast<std::size_t>(node.y)*width+node.x);
                for(const auto& d:NEIGHBORS8){
                    const int nx=node.x+d[0],ny=node.y+d[1];
                    if(nx<0||ny<0||nx>=width||ny>=height||!inside_region(nx,ny)||!model.is_ink(nx,ny))continue;
                    const auto i=static_cast<std::size_t>(ny)*width+nx;
                    const float cover=coverage[i];
                    if(!(cover>0.0f)){
                        if(component[i]<0){component[i]=id;queue.push_back({nx,ny,std::numeric_limits<float>::infinity()});}
                        continue;
                    }
                    const float step=(d[0]&&d[1])?diagonal:1.0f;
                    const float remaining=(std::isinf(node.budget)?cover+2.0f*PX:node.budget)-step;
                    if(remaining<0.0f||remaining<=budget[i])continue;
                    if(budget[i]<0.0f)touched.push_back(i);
                    budget[i]=remaining;
                    queue.push_back({nx,ny,remaining});
                }
            }
            for(const auto i:touched)budget[i]=-1.0f;
            if(component_pixels.empty())continue;

            int x0=width-1,y0=height-1,x1=0,y1=0;
            for(const auto i:component_pixels){
                const int px=static_cast<int>(i%static_cast<std::size_t>(width));
                const int py=static_cast<int>(i/static_cast<std::size_t>(width));
                x0=std::min(x0,px);y0=std::min(y0,py);x1=std::max(x1,px);y1=std::max(y1,py);
            }
            std::vector<std::size_t> wall;
            const auto enclosed=add_enclosed(width,height,model,coverage,component_pixels,
                                               {{x0,y0,x1,y1}},wall,max_coverage);
            const auto pieces=split_at_waists(width,height,model,enclosed,wall,
                                                options.waist,options.hollow_fraction);
            for(const auto& piece:pieces){
                const auto mass=describe_mass(width,height,model,coverage,piece,options);
                if(mass)output.push_back(*mass);
            }
        }
    }
    return output;
}

std::vector<Mass> inspect_masses(const image::GrayImage& grayscale,
                                 const std::vector<DetectedLine>& detected_lines,
                                 const InspectOptions& options) {
    return inspect_masses_impl(grayscale,detected_lines,options,nullptr);
}

std::vector<Mass> inspect_region(const image::GrayImage& grayscale,
                                 const std::vector<DetectedLine>& detected_lines,
                                 double x,double y,double radius,
                                 const InspectOptions& options,
                                 const std::string& exclude_line_id,
                                 const std::vector<std::string>& keep_line_ids) {
    if(!(radius>=0.0)||!std::isfinite(radius)||!std::isfinite(x)||!std::isfinite(y))
        throw std::invalid_argument("region center and radius must be finite; radius must be non-negative");
    RegionSearch region{x,y,radius,exclude_line_id,keep_line_ids};
    return inspect_masses_impl(grayscale,detected_lines,options,&region);
}

std::optional<EndInspection> inspect_end(const image::GrayImage& grayscale,
                                         const std::vector<DetectedLine>& detected_lines,
                                         const std::string& line_id,
                                         int end,
                                         const InspectOptions& options) {
    if(end!=0&&end!=1)throw std::invalid_argument("line end must be 0 or 1");
    const auto it=std::find_if(detected_lines.begin(),detected_lines.end(),
        [&](const DetectedLine& line){return line.id==line_id;});
    if(it==detected_lines.end()||it->closed||it->points.size()<2)return std::nullopt;
    const auto& p=it->points;
    const Point2 endpoint=end==0?p.front():p.back();
    const Point2 inner=end==0?p[std::min<std::size_t>(p.size()-1,3)]
                              :p[p.size()-1-std::min<std::size_t>(p.size()-1,3)];
    const double length=std::hypot(endpoint.x-inner.x,endpoint.y-inner.y);
    const double dx=(endpoint.x-inner.x)/(length>0.0?length:1.0);
    const double dy=(endpoint.y-inner.y)/(length>0.0?length:1.0);
    double line_length=it->length;
    if(!(line_length>0.0)){
        for(std::size_t k=1;k<p.size();++k)
            line_length+=std::hypot(p[k].x-p[k-1].x,p[k].y-p[k-1].y);
    }
    const double attach=it->thickness*0.5+options.attach*PX;
    double radius=options.end_radius*std::max(it->thickness,PX);
    const double max_radius=std::max(radius,std::min(2.0*line_length,8.0*radius));
    EndInspection result;
    result.line_id=line_id;result.end=end;result.x=endpoint.x;result.y=endpoint.y;
    result.dx=dx;result.dy=dy;

    for(int attempt=0;attempt<4;++attempt){
        auto masses=inspect_region(grayscale,detected_lines,endpoint.x,endpoint.y,radius,
                                   options,line_id);
        double best=std::numeric_limits<double>::infinity();
        std::optional<Mass> selected;
        for(const auto& mass:masses){
            double distance=std::numeric_limits<double>::infinity();
            for(const auto index:mass.pixel_indices){
                const int x=static_cast<int>(index%static_cast<std::size_t>(grayscale.width));
                const int y=static_cast<int>(index/static_cast<std::size_t>(grayscale.width));
                distance=std::min(distance,std::hypot(x-endpoint.x,y-endpoint.y));
            }
            if(distance<=attach&&distance<best){best=distance;selected=mass;}
        }
        if(!selected||radius>=max_radius){
            result.mass=selected;
            if(selected)result.mass_distance=best;
            break;
        }
        double farthest=0.0;
        for(const auto index:selected->pixel_indices){
            const int x=static_cast<int>(index%static_cast<std::size_t>(grayscale.width));
            const int y=static_cast<int>(index/static_cast<std::size_t>(grayscale.width));
            farthest=std::max(farthest,std::hypot(x-endpoint.x,y-endpoint.y));
        }
        result.mass=selected;result.mass_distance=best;
        if(farthest<radius-1.5*PX)break;
        radius=std::min(max_radius,2.0*radius);
    }
    result.radius=radius;
    return result;
}


std::vector<AlongMass> inspect_along(const image::GrayImage& grayscale,
                                     const std::vector<DetectedLine>& detected_lines,
                                     const std::string& line_id,
                                     const InspectOptions& options) {
    const auto it=std::find_if(detected_lines.begin(),detected_lines.end(),
        [&](const DetectedLine& line){return line.id==line_id;});
    if(it==detected_lines.end()||it->closed||it->points.size()<2)return {};
    const auto& points=it->points;
    std::vector<double> arc(points.size(),0.0);
    for(std::size_t k=1;k<points.size();++k)
        arc[k]=arc[k-1]+std::hypot(points[k].x-points[k-1].x,points[k].y-points[k-1].y);
    const double total=arc.back()>0.0?arc.back():1.0;
    const double thickness=it->thickness;
    const double contact_limit=thickness*0.5+options.attach*PX;
    double radius=2.0*options.end_radius*std::max(thickness,PX);

    struct Foot {
        double distance{std::numeric_limits<double>::infinity()};
        double arc{0.0},x{0.0},y{0.0},ux{1.0},uy{0.0};
    };
    const auto foot=[&](double x,double y){
        Foot best;
        for(std::size_t k=1;k<points.size();++k){
            const auto& a=points[k-1];const auto& b=points[k];
            const double dx=b.x-a.x,dy=b.y-a.y,length2=dx*dx+dy*dy;
            const double length=std::sqrt(length2);
            const double u=length2>0.0
                ?clamp(((x-a.x)*dx+(y-a.y)*dy)/length2,0.0,1.0):0.0;
            const double fx=a.x+u*dx,fy=a.y+u*dy;
            const double distance=std::hypot(x-fx,y-fy);
            if(distance<best.distance){
                const double norm=length>0.0?length:1.0;
                best={distance,arc[k-1]+u*length,fx,fy,dx/norm,dy/norm};
            }
        }
        return best;
    };

    std::vector<std::pair<Mass,double>> found;
    for(int attempt=0;attempt<3;++attempt){
        RegionSearch region;
        region.radius=radius;
        region.exclude_line_id=line_id;
        region.path=points;
        region.corridor=true;
        const auto masses=inspect_masses_impl(grayscale,detected_lines,options,&region);
        found.clear();
        bool touches_edge=false;
        for(const auto& mass:masses){
            double nearest=std::numeric_limits<double>::infinity();
            double farthest=0.0;
            for(const auto index:mass.pixel_indices){
                const int x=static_cast<int>(index%static_cast<std::size_t>(grayscale.width));
                const int y=static_cast<int>(index/static_cast<std::size_t>(grayscale.width));
                const double distance=foot(x,y).distance;
                nearest=std::min(nearest,distance);
                farthest=std::max(farthest,distance);
            }
            if(nearest>contact_limit)continue;
            found.emplace_back(mass,nearest);
            if(farthest>=radius-1.5*PX)touches_edge=true;
        }
        if(!touches_edge)break;
        radius*=2.0;
    }

    std::vector<AlongMass> output;
    output.reserve(found.size());
    for(const auto& entry:found){
        const Mass& mass=entry.first;
        const Point2 center=mass.ellipse
            ?Point2{mass.ellipse->cx,mass.ellipse->cy}
            :Point2{mass.x,mass.y};
        const Foot center_foot=foot(center.x,center.y);
        double span_start=std::numeric_limits<double>::infinity();
        double span_end=-std::numeric_limits<double>::infinity();
        for(const auto index:mass.pixel_indices){
            const int x=static_cast<int>(index%static_cast<std::size_t>(grayscale.width));
            const int y=static_cast<int>(index/static_cast<std::size_t>(grayscale.width));
            const Foot pixel_foot=foot(x,y);
            if(pixel_foot.distance<=contact_limit){
                span_start=std::min(span_start,pixel_foot.arc);
                span_end=std::max(span_end,pixel_foot.arc);
            }
        }
        const double cross=(center.x-center_foot.x)*center_foot.uy-
                           (center.y-center_foot.y)*center_foot.ux;
        AlongMass result;
        result.mass=mass;
        result.arc_position=center_foot.arc;
        result.fraction=center_foot.arc/total;
        result.side=center_foot.distance<=thickness*0.5
            ?"on_line":(cross>0.0?"left":"right");
        result.signed_offset=(cross>=0.0?1.0:-1.0)*center_foot.distance;
        result.contact_distance=entry.second;
        result.arc_span={{std::isfinite(span_start)?span_start:0.0,
                          std::isfinite(span_end)?span_end:0.0}};
        result.center=center;
        output.push_back(std::move(result));
    }
    std::stable_sort(output.begin(),output.end(),
        [](const AlongMass& a,const AlongMass& b){return a.arc_position<b.arc_position;});
    return output;
}


PreparedInspector::PreparedInspector(image::GrayImage grayscale,
                                     std::vector<DetectedLine> detected_lines,
                                     InspectOptions options)
    : grayscale_(std::move(grayscale)),
      lines_(std::move(detected_lines)),
      options_(std::move(options)) {}

const std::vector<Mass>& PreparedInspector::masses() const {
    if(!masses_cache_)masses_cache_=inspect_masses(grayscale_,lines_,options_);
    return *masses_cache_;
}

const std::vector<EndInspection>& PreparedInspector::ends() const {
    if(ends_cache_)return *ends_cache_;
    ends_cache_.emplace();
    const auto& global_masses=masses();
    for(const auto& line:lines_){
        if(line.closed||line.points.size()<2)continue;
        const auto& p=line.points;
        double length=line.length;
        if(!(length>0.0)){
            for(std::size_t k=1;k<p.size();++k)
                length+=std::hypot(p[k].x-p[k-1].x,p[k].y-p[k-1].y);
        }
        for(int end=0;end<2;++end){
            const Point2 endpoint=end==0?p.front():p.back();
            const Point2 inner=end==0?p[std::min<std::size_t>(p.size()-1,3)]
                                      :p[p.size()-1-std::min<std::size_t>(p.size()-1,3)];
            const double norm=std::hypot(endpoint.x-inner.x,endpoint.y-inner.y);
            EndInspection info;
            info.line_id=line.id;info.end=end;info.x=endpoint.x;info.y=endpoint.y;
            info.dx=(endpoint.x-inner.x)/(norm>0.0?norm:1.0);
            info.dy=(endpoint.y-inner.y)/(norm>0.0?norm:1.0);
            const double limit=line.thickness*0.5+options_.attach*PX;
            double best=std::numeric_limits<double>::infinity();
            for(const auto& mass:global_masses){
                double distance=std::numeric_limits<double>::infinity();
                for(const auto index:mass.pixel_indices){
                    const int x=static_cast<int>(index%static_cast<std::size_t>(grayscale_.width));
                    const int y=static_cast<int>(index/static_cast<std::size_t>(grayscale_.width));
                    distance=std::min(distance,std::hypot(x-endpoint.x,y-endpoint.y));
                }
                if(distance<=limit&&distance<best){
                    best=distance;info.mass=mass;info.mass_distance=distance;
                }
            }
            ends_cache_->push_back(std::move(info));
        }
    }
    return *ends_cache_;
}

std::vector<Mass> PreparedInspector::inspect_region(
    double x,double y,double radius,const std::string& exclude_line_id,
    const std::vector<std::string>& keep_line_ids) const {
    return bete::inspect::inspect_region(grayscale_,lines_,x,y,radius,options_,
                                         exclude_line_id,keep_line_ids);
}

std::optional<EndInspection> PreparedInspector::inspect_end(const std::string& line_id,int end) const {
    return bete::inspect::inspect_end(grayscale_,lines_,line_id,end,options_);
}

std::vector<AlongMass> PreparedInspector::inspect_along(const std::string& line_id) const {
    return bete::inspect::inspect_along(grayscale_,lines_,line_id,options_);
}

PreparedInspector prepare(image::GrayImage grayscale,
                          std::vector<DetectedLine> detected_lines,
                          InspectOptions options) {
    return PreparedInspector(std::move(grayscale),std::move(detected_lines),std::move(options));
}

InspectResult inspect(const image::GrayImage& grayscale,
                      const std::vector<DetectedLine>& detected_lines,
                      const InspectOptions& options) {
    auto prepared=prepare(grayscale,detected_lines,options);
    InspectResult result;
    result.masses=prepared.masses();
    result.ends=prepared.ends();
    return result;
}

} // namespace bete::inspect
