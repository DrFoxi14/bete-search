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
