#include "bete/relations.hpp"

#include <algorithm>
#include <cmath>
#include <limits>
#include <numeric>
#include <stdexcept>
#include <tuple>
#include <utility>

namespace bete::relations {
namespace {

double wrap_axial(double angle) {
    angle=std::fmod(angle,kPi);
    if(angle<0.0)angle+=kPi;
    return angle;
}

double measured_length(const InputLine& line) {
    if(line.length>0.0)return line.length;
    const auto ends=ends_of(line);
    if(!ends)return 0.0;
    return std::hypot(ends->b.x-ends->a.x,ends->b.y-ends->a.y);
}

double weighted_median_thickness(const std::vector<std::tuple<double,double,std::size_t>>& values) {
    if(values.empty())return 0.0;
    auto sorted=values;
    std::stable_sort(sorted.begin(),sorted.end(),[](const auto& a,const auto& b){
        return std::get<0>(a)<std::get<0>(b);
    });
    double total=0.0;
    for(const auto& item:sorted)total+=std::get<1>(item);
    double accumulated=0.0;
    for(const auto& item:sorted){
        accumulated+=std::get<1>(item);
        if(accumulated>=total*0.5)return std::get<0>(item);
    }
    return std::get<0>(sorted.back());
}

struct Piece {
    std::string id;
    double u0{0.0},u1{0.0},v{0.0},vA{0.0},vB{0.0},thickness{0.0},length{0.0};
};
struct RawRow {
    std::vector<Piece> pieces;
    double v_last{0.0};
    double min_thickness{0.0};
};
struct RowInfo {
    std::vector<std::string> ids;
    double a{0.0},b{0.0},v{0.0},thickness{0.0},cover{0.0},u0{0.0},u1{0.0};
};

double interval_overlap(const RowInfo& a,const RowInfo& b) {
    const double overlap=std::max(0.0,std::min(a.u1,b.u1)-std::max(a.u0,b.u0));
    return overlap/std::max(1e-9,std::min(a.u1-a.u0,b.u1-b.u0));
}
bool similar_rows(const RowInfo& a,const RowInfo& b,double gap,const Defaults& options) {
    return interval_overlap(a,b)>=0.5 &&
        std::min(a.cover,b.cover)>=options.staff_cover*std::max(a.cover,b.cover) &&
        std::max(a.thickness,b.thickness)<=
            2.5*std::min(a.thickness,b.thickness)+0.25*gap;
}

} // namespace

double median(std::vector<double> values) {
    if(values.empty())return 0.0;
    std::sort(values.begin(),values.end());
    const std::size_t m=values.size()/2;
    return values.size()%2?values[m]:0.5*(values[m-1]+values[m]);
}

std::optional<Segment2> ends_of(const InputLine& line) {
    if(line.type=="straight"&&line.segment)return line.segment;
    if(line.points.empty())return std::nullopt;
    return Segment2{line.points.front(),line.points.back()};
}

std::optional<double> axial(const InputLine& line) {
    const auto ends=ends_of(line);
    if(!ends)return std::nullopt;
    return wrap_axial(std::atan2(ends->b.y-ends->a.y,ends->b.x-ends->a.x));
}

double angular_difference(double a,double b) {
    double d=std::fmod(std::abs(a-b),kPi);
    return d>kPi*0.5?kPi-d:d;
}

double distance_to_segment(double x,double y,double ax,double ay,double bx,double by) {
    const double dx=bx-ax,dy=by-ay,l2=dx*dx+dy*dy;
    const double t=l2>0.0?std::max(0.0,std::min(1.0,((x-ax)*dx+(y-ay)*dy)/l2)):0.0;
    return std::hypot(x-ax-t*dx,y-ay-t*dy);
}

double union_length(std::vector<std::array<double,2>> intervals) {
    if(intervals.empty())return 0.0;
    std::sort(intervals.begin(),intervals.end(),[](const auto& a,const auto& b){
        return a[0]<b[0];
    });
    double total=0.0,a=-std::numeric_limits<double>::infinity(),
           b=-std::numeric_limits<double>::infinity();
    for(const auto& interval:intervals){
        const double p=interval[0],q=interval[1];
        if(p>b){if(b>a)total+=b-a;a=p;b=q;}
        else if(q>b)b=q;
    }
    if(b>a)total+=b-a;
    return total;
}

double dominant_direction(const std::vector<InputLine>& lines) {
    constexpr std::size_t bins=720;
    std::array<double,bins> histogram{};
    for(const auto& line:lines){
        if(line.type!="straight"||line.closed)continue;
        const auto angle=axial(line);
        if(!angle)continue;
        const auto bin=static_cast<std::size_t>(std::floor(*angle/kPi*bins))%bins;
        const double length=measured_length(line);
        histogram[bin]+=length*length;
    }
    const double histogram_weight=std::accumulate(histogram.begin(),histogram.end(),0.0);
    if(!(histogram_weight>0.0))return 0.0;
    std::array<double,bins> smoothed{};
    for(std::size_t i=0;i<bins;++i)
        for(int k=-4;k<=4;++k){
            const auto idx=(static_cast<int>(i)+k+static_cast<int>(bins))%static_cast<int>(bins);
            smoothed[i]+=histogram[static_cast<std::size_t>(idx)]*(5-std::abs(k));
        }
    std::size_t best=0;
    for(std::size_t i=1;i<bins;++i)if(smoothed[i]>smoothed[best])best=i;
    const double a0=(static_cast<double>(best)+0.5)/bins*kPi;
    double sx=0.0,sy=0.0;
    for(const auto& line:lines){
        if(line.type!="straight"||line.closed)continue;
        const auto angle=axial(line);
        if(!angle||angular_difference(*angle,a0)>1.5*kDeg)continue;
        const double length=measured_length(line),weight=length*length;
        sx+=weight*std::cos(2.0**angle);
        sy+=weight*std::sin(2.0**angle);
    }
    return sx!=0.0||sy!=0.0?wrap_axial(0.5*std::atan2(sy,sx)):a0;
}

std::vector<Staff> find_staves(const std::vector<InputLine>& lines,
                               double theta,const Defaults& options) {
    const Point2 d{std::cos(theta),std::sin(theta)};
    const Point2 n{-d.y,d.x};
    const auto U=[&](const Point2& p){return p.x*d.x+p.y*d.y;};
    const auto V=[&](const Point2& p){return p.x*n.x+p.y*n.y;};

    std::vector<Piece> pieces;
    for(const auto& line:lines){
        if(line.type!="straight"||line.closed||!(line.thickness>0.0))continue;
        const auto angle=axial(line);
        if(!angle||angular_difference(*angle,theta)>options.row_angle*kDeg)continue;
        const auto ends=ends_of(line);
        if(!ends)continue;
        const double u1=U(ends->a),u2=U(ends->b);
        const double v1=V(ends->a),v2=V(ends->b);
        pieces.push_back({line.id,std::min(u1,u2),std::max(u1,u2),
            (v1+v2)*0.5,u1<u2?v1:v2,u1<u2?v2:v1,
            line.thickness,std::abs(u2-u1)});
    }
    std::stable_sort(pieces.begin(),pieces.end(),[](const Piece& a,const Piece& b){return a.v<b.v;});

    std::vector<RawRow> rows;
    for(const auto& piece:pieces){
        if(!rows.empty()&&piece.v-rows.back().v_last<=
           std::max(1.0,0.75*std::min(piece.thickness,rows.back().min_thickness))){
            auto& row=rows.back();
            row.pieces.push_back(piece);
            row.v_last=piece.v;
            row.min_thickness=std::min(row.min_thickness,piece.thickness);
        }else rows.push_back({{piece},piece.v,piece.thickness});
    }

    std::vector<RowInfo> row_info;
    row_info.reserve(rows.size());
    for(const auto& row:rows){
        std::vector<std::tuple<double,double,std::size_t>> weighted;
        for(std::size_t i=0;i<row.pieces.size();++i)
            weighted.emplace_back(row.pieces[i].thickness,row.pieces[i].length,i);
        const double thickness=weighted_median_thickness(weighted);
        std::vector<const Piece*> kept;
        for(const auto& piece:row.pieces)
            if(piece.thickness<=2.5*thickness)kept.push_back(&piece);
        if(kept.empty())continue;

        double su=0.0,sv=0.0,suu=0.0,suv=0.0,sw=0.0;
        std::vector<std::array<double,2>> intervals;
        double v_weighted=0.0,wsum=0.0,u0=std::numeric_limits<double>::infinity(),
               u1=-std::numeric_limits<double>::infinity();
        std::vector<std::string> ids;
        for(const auto* piece:kept){
            ids.push_back(piece->id);
            intervals.push_back({piece->u0,piece->u1});
            const double w=piece->length;
            v_weighted+=piece->v*w;wsum+=w;
            u0=std::min(u0,piece->u0);u1=std::max(u1,piece->u1);
            for(const auto& endpoint:std::array<std::array<double,2>,2>{{
                {{piece->u0,piece->vA}},{{piece->u1,piece->vB}}
            }}){
                const double u=endpoint[0],v=endpoint[1],weight=piece->length+1e-6;
                su+=weight*u;sv+=weight*v;suu+=weight*u*u;suv+=weight*u*v;sw+=weight;
            }
        }
        const double denominator=sw*suu-su*su;
        const double slope=std::abs(denominator)>1e-9?(sw*suv-su*sv)/denominator:0.0;
        const double intercept=(sv-slope*su)/std::max(sw,1e-12);
        row_info.push_back({std::move(ids),intercept,slope,
            v_weighted/std::max(wsum,1e-12),thickness,union_length(std::move(intervals)),u0,u1});
    }
    std::stable_sort(row_info.begin(),row_info.end(),[](const RowInfo& a,const RowInfo& b){return a.v<b.v;});

    std::vector<bool> used(row_info.size(),false);
    std::vector<Staff> staves;
    for(std::size_t i=0;i<row_info.size();++i){
        if(used[i])continue;
        const auto& A=row_info[i];
        std::ptrdiff_t second=-1;
        for(std::size_t k=i+1;k<row_info.size();++k){
            if(used[k])continue;
            if(similar_rows(A,row_info[k],row_info[k].v-A.v,options)){
                second=static_cast<std::ptrdiff_t>(k);break;
            }
        }
        if(second<0)continue;
        const std::size_t j=static_cast<std::size_t>(second);
        const double gap=row_info[j].v-A.v;
        std::vector<std::size_t> pick{i,j};
        for(int m=2;m<5;++m){
            const double want=A.v+m*gap;
            double best_distance=options.staff_equidistance*gap;
            std::ptrdiff_t best=-1;
            for(std::size_t k=pick.back()+1;k<row_info.size()&&row_info[k].v<=want+best_distance;++k){
                if(used[k]||!similar_rows(A,row_info[k],gap,options))continue;
                const double distance=std::abs(row_info[k].v-want);
                if(distance<=best_distance){best_distance=distance;best=static_cast<std::ptrdiff_t>(k);}
            }
            if(best<0)break;
            pick.push_back(static_cast<std::size_t>(best));
        }
        if(pick.size()<5)continue;
        std::array<const RowInfo*,5> selected{};
        std::array<double,4> gaps{};
        for(std::size_t k=0;k<5;++k)selected[k]=&row_info[pick[k]];
        for(std::size_t k=0;k<4;++k)gaps[k]=selected[k+1]->v-selected[k]->v;
        const double step=median(std::vector<double>(gaps.begin(),gaps.end()));
        bool equidistant=true;
        for(const double g:gaps)
            if(std::abs(g-step)>options.staff_equidistance*step)equidistant=false;
        if(!equidistant)continue;
        double max_thickness=0.0,max_cover=0.0,min_cover=std::numeric_limits<double>::infinity();
        std::vector<double> row_thickness,row_u0,row_u1,row_slope;
        for(const auto* row:selected){
            max_thickness=std::max(max_thickness,row->thickness);
            max_cover=std::max(max_cover,row->cover);
            min_cover=std::min(min_cover,row->cover);
            row_thickness.push_back(row->thickness);
            row_u0.push_back(row->u0);row_u1.push_back(row->u1);row_slope.push_back(row->b);
        }
        if(step<3.0*max_thickness||min_cover<options.staff_cover*max_cover||
           max_cover<options.staff_min_length*step)continue;
        Staff staff;
        for(std::size_t k=0;k<5;++k)
            staff.rows[k]={selected[k]->a,selected[k]->b,selected[k]->ids,
                           selected[k]->thickness,selected[k]->cover,
                           selected[k]->u0,selected[k]->u1};
        staff.step=step;
        staff.thickness=median(std::move(row_thickness));
        staff.u0=median(std::move(row_u0));
        staff.u1=median(std::move(row_u1));
        staff.slope=median(std::move(row_slope));
        for(const auto k:pick)used[k]=true;
        staves.push_back(std::move(staff));
    }
    return staves;
}

double staff_pos_prov(const Staff& staff,double U,double V) {
    std::array<double,5> rows{};
    for(std::size_t k=0;k<5;++k)rows[k]=staff.rows[k].a+staff.rows[k].b*U;
    if(V<=rows[0])return -2.0-(rows[0]-V)/std::max(1e-9,rows[1]-rows[0]);
    if(V>=rows[4])return 2.0+(V-rows[4])/std::max(1e-9,rows[4]-rows[3]);
    for(std::size_t k=0;k<4;++k)
        if(V<=rows[k+1])
            return static_cast<double>(k)-2.0+(V-rows[k])/std::max(1e-9,rows[k+1]-rows[k]);
    return 2.0;
}

std::optional<Projection> project_point(const Frame& frame,
                                        const std::vector<Staff>& staves,
                                        double x,double y,
                                        std::optional<std::size_t> staff_id) {
    const double U=x*frame.d.x+y*frame.d.y;
    const double V=x*frame.n.x+y*frame.n.y;
    const auto local=[&](const Staff& staff){
        const double pv=staff_pos_prov(staff,U,V);
        const double u=frame.sign>0?(U-staff.u0)/staff.step:(staff.u1-U)/staff.step;
        return Projection{0,u,frame.sign*pv};
    };
    if(staff_id){
        if(*staff_id>=staves.size())return std::nullopt;
        auto out=local(staves[*staff_id]);out.staff=*staff_id;return out;
    }
    std::optional<Projection> best;
    double best_score=std::numeric_limits<double>::infinity();
    for(std::size_t k=0;k<staves.size();++k){
        auto candidate=local(staves[k]);candidate.staff=k;
        const auto& staff=staves[k];
        const double outside=std::max(0.0,std::max(2.0*staff.step+staff.u0-U,
                                                    U-(staff.u1+2.0*staff.step)))/staff.step;
        const double score=std::abs(candidate.v)+4.0*outside;
        if(score<best_score){best_score=score;best=candidate;}
    }
    return best;
}

Projector::Projector(Frame frame,std::vector<Staff> staves)
    : frame_(std::move(frame)),staves_(std::move(staves)) {}

std::optional<Projection> Projector::operator()(double x,double y,
        std::optional<std::size_t> staff_id) const {
    return project_point(frame_,staves_,x,y,staff_id);
}

Projector make_projector(Frame frame,std::vector<Staff> staves) {
    return Projector(std::move(frame),std::move(staves));
}

std::optional<Shape> shape_of(const inspect::Mass& mass) {
    double cx=mass.x,cy=mass.y,a=0.0,b=0.0,angle=0.0;
    if(mass.ellipse){
        cx=mass.ellipse->cx;cy=mass.ellipse->cy;
        a=mass.ellipse->a;b=mass.ellipse->b;
        angle=mass.ellipse->angle_degrees;
    }else{
        a=mass.moments.a;b=mass.moments.b;
        angle=mass.moments.angle_degrees;
    }
    if(!(a>0.0&&b>0.0))return std::nullopt;
    double axis=wrap_axial(-angle*kDeg);
    if(b>a){std::swap(a,b);axis=wrap_axial(axis+kPi*0.5);}
    return Shape{cx,cy,a,b,axis};
}

GeometryResult analyze_staff_geometry(const std::vector<InputLine>& lines,
                                      const Defaults& options) {
    GeometryResult out;
    out.frame.theta=dominant_direction(lines);
    out.frame.d={std::cos(out.frame.theta),std::sin(out.frame.theta)};
    out.frame.n={-out.frame.d.y,out.frame.d.x};
    out.staves=find_staves(lines,out.frame.theta,options);
    if(!out.staves.empty()){
        std::vector<double> steps;
        for(const auto& staff:out.staves)steps.push_back(staff.step);
        out.frame.staff_theta=out.frame.theta;
        out.frame.step=median(std::move(steps));
        out.frame.orientation="undetermined";
    }
    return out;
}

} // namespace bete::relations
