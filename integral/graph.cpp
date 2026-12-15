#include <climits>
#include <stdexcept>
#include <string>
#include <algorithm>
#include <iostream>
#include <numeric>
#include <vector>
using namespace std;

struct Run {
	int x, a, b;
	vector<int> in, out;
	int root;
};
struct Graph {
	vector<Run> r;
	int components=0, edges=0;
	int find(int i) {
		while (i!=r[i].root) i=r[i].root=r[r[i].root].root;
		return i;
	}
	Graph(int w,int h,const vector<unsigned char>& ink,bool flip) {
		int start=0;
		vector<unsigned char> roundtrip(ink.size());
		auto at=[&](int x,int y){return flip?x*w+y:y*w+x;};
		for(int x=0;x<(flip?h:w);++x) {
			int end=r.size(), k=start;
			start=end;
			for(int y=0;y<(flip?w:h);) {
				if(!ink[at(x,y)]) {++y;continue;}
				int a=y;
				while(y<(flip?w:h)&&ink[at(x,y)]) ++y;
				int i=r.size();
				r.push_back({x,a,y-1,{},{},i});
				++components;
				while(k<end&&r[k].b+1<a) ++k;
				for(int j=k;j<end&&r[j].a<=y;++j) {
					r[j].out.push_back(i);
					r[i].in.push_back(j);
					++edges;
					int u=find(j),v=find(i);
					if(u!=v) {r[u].root=v;--components;}
				}
			}
		}
		for(auto it=r.rbegin();it!=r.rend();++it) {
			for(int y=it->a;y<=it->b;++y) roundtrip[at(it->x,y)]=255;
		}
		if(roundtrip!=ink) throw runtime_error("ink mismatch");
	}
	int holes() const {return edges-int(r.size())+components;}
	struct Path {vector<int> nodes;};
};

// Each chain is charged only on first use. Reverse edges allow reassignment.
struct Flow {
	struct Edge {int to,rev,cap,cost;};
	vector<vector<Edge>> adj;
	vector<vector<int>> chains;
	int source,sink;
	void arc(int u,int v,int cap,int cost) {
		int i=adj[u].size(),j=adj[v].size();
		adj[u].push_back({v,j,cap,cost});
		adj[v].push_back({u,i,0,-cost});
	}
	Flow(const Graph& g,bool requireEdge=false) {
		vector<int> owner(g.r.size(),-1);
		for(int i=0;i<int(g.r.size());++i) if(owner[i]<0) {
			int k=i;
			chains.emplace_back();
			for(;;) {
				owner[k]=chains.size()-1;
				chains.back().push_back(k);
				if(g.r[k].out.size()!=1) break;
				int next=g.r[k].out.front();
				if(g.r[next].in.size()!=1) break;
				k=next;
			}
		}
		int n=chains.size();
		source=2*n;sink=source+1;
		adj.resize(sink+1);
		for(int i=0;i<n;++i) {
			const auto& head=g.r[chains[i].front()];
			if(requireEdge&&head.in.empty()&&head.out.empty()) continue;
			arc(source,2*i,n,0);
			arc(2*i,2*i+1,1,-int(chains[i].size()));
			arc(2*i,2*i+1,n,0);
			arc(2*i+1,sink,n,0);
			for(int j:g.r[chains[i].back()].out) arc(2*i+1,2*owner[j],n,0);
		}
	}
	using Step=pair<int,int>;
	vector<vector<Step>> history;
	int augment() {
		vector<int> d(adj.size(),INT_MAX);
		vector<bool> queued(adj.size());
		vector<Step> parent(adj.size());
		vector<int> q{source};
		d[source]=0;
		for(size_t k=0;k<q.size();++k) {
			int u=q[k];
			queued[u]=false;
			if(u==sink) continue;
			for(int j=0;j<int(adj[u].size());++j) {
				auto e=adj[u][j];
				if(!e.cap||e.to==source||d[e.to]<=d[u]+e.cost) continue;
				d[e.to]=d[u]+e.cost;
				parent[e.to]={u,j};
				if(!queued[e.to]) {q.push_back(e.to);queued[e.to]=true;}
			}
		}
		if(d[sink]>=0) return 0;
		history.emplace_back();
		for(int v=sink;v!=source;) {
			auto [u,j]=parent[v];
			auto& e=adj[u][j];
			--e.cap;++adj[v][e.rev].cap;
			history.back().push_back({u,j});
			v=u;
		}
		return -d[sink];
	}
	// An occupied reward arc can be cancelled in an equally good flow
	// exactly when its reverse is on a zero reduced-cost residual cycle.
	vector<bool> mandatory(int runs) const {
		int n=adj.size();
		vector<int> potential(n),q(n);
		iota(q.begin(),q.end(),0);
		vector<bool> queued(n,true);
		for(size_t k=0;k<q.size();++k) {
			int u=q[k];
			queued[u]=false;
			for(auto e:adj[u]) if(e.cap&&potential[e.to]>potential[u]+e.cost) {
				potential[e.to]=potential[u]+e.cost;
				if(!queued[e.to]) {queued[e.to]=true;q.push_back(e.to);}
			}
		}
		auto tight=[&](int u,Edge e){return e.cap&&potential[e.to]==potential[u]+e.cost;};
		vector<vector<int>> edges(n),back(n);
		for(int u=0;u<n;++u) for(auto e:adj[u]) if(tight(u,e)) {
			edges[u].push_back(e.to);
			back[e.to].push_back(u);
		}
		vector<int> finished,cursor(n),component(n,-1);
		vector<bool> seen(n);
		for(int i=0;i<n;++i) if(!seen[i]) {
			vector<int> stack{i};
			seen[i]=true;
			while(!stack.empty()) {
				int u=stack.back();
				if(cursor[u]==int(edges[u].size())) {
					stack.pop_back();finished.push_back(u);
				} else {
					int v=edges[u][cursor[u]++];
					if(!seen[v]) {seen[v]=true;stack.push_back(v);}
				}
			}
		}
		reverse(finished.begin(),finished.end());
		for(int i:finished) if(component[i]<0) {
			vector<int> stack{i};
			component[i]=i;
			while(!stack.empty()) {
				int u=stack.back();stack.pop_back();
				for(int v:back[u]) if(component[v]<0) {
					component[v]=i;stack.push_back(v);
				}
			}
		}
		vector<bool> fixed(runs);
		for(int i=0;i<int(chains.size());++i) {
			int u=2*i;
			for(auto e:adj[u]) if(e.cost<0&&!e.cap) {
				if(tight(e.to,adj[e.to][e.rev])&&component[u]==component[e.to]) continue;
				for(int id:chains[i]) fixed[id]=true;
			}
		}
		return fixed;
	}
	vector<Graph::Path> extract(int count) {
		while(int(history.size())>count) {
			for(auto [u,j]:history.back()) {
				auto& e=adj[u][j];
				++e.cap;--adj[e.to][e.rev].cap;
			}
			history.pop_back();
		}
		vector<Graph::Path> paths;
		vector<vector<int>> ids(chains.size());
		for(auto e:adj[source]) for(int k=adj[e.to][e.rev].cap;k>0;--k) {
			ids[e.to/2].push_back(paths.size());
			paths.emplace_back();
		}
		for(int i=0;i<int(chains.size());++i) {
			int pos=0;
			for(auto e:adj[2*i+1]) if(e.to>2*i+1) {
				for(int k=adj[e.to][e.rev].cap;k>0;--k) {
					int id=ids[i].at(pos++);
					auto& v=paths[id].nodes;
					v.insert(v.end(),chains[i].begin(),chains[i].end());
					if(e.to!=sink) ids[e.to/2].push_back(id);
				}
			}
			if(pos!=int(ids[i].size())) throw runtime_error("flow mismatch");
		}
		return paths;
	}
};

vector<Graph::Path> staffHypothesis(Flow& flow,long long& total) {
	int gap=0, stop=0, previous=0;
	vector<int> scores;
	for(;;) {
		int score=flow.augment();
		if(!score) break;
		if(scores.size()%5==0) {
			if(previous-score>gap) {gap=previous-score;stop=scores.size();}
			if(score<=gap) break;
		}
		previous=score;
		scores.push_back(score);
	}
	// A terminal full group also competes with the next (empty) group.
	if(scores.size()%5==0&&previous>gap) stop=scores.size();
	total=accumulate(scores.begin(),scores.begin()+stop,0LL);
	return flow.extract(stop);
}
void uncross(vector<Graph::Path>& paths,const Graph& g) {
	vector<vector<int>> original;
	int width=0;
	for(auto& p:paths) {
		original.push_back(p.nodes);
		width=max(width,g.r[p.nodes.back()].x+1);
		p.nodes.clear();
	}
	vector<vector<int>> arrivals(g.r.size());
	for(int x=0;x<width;++x) {
		vector<pair<int,int>> links;
		for(int j=0;j<int(original.size());++j) {
			auto& v=original[j];
			int k=x-g.r[v.front()].x;
			if(k<0||k>=int(v.size())) continue;
			if(k==0) arrivals[v[k]].push_back(j);
			links.emplace_back(v[k],k+1<int(v.size())?v[k+1]:-1);
		}
		sort(links.begin(),links.end());
		for(auto it=links.begin();it!=links.end();) {
			int node=it->first;
			for(int id:arrivals[node]) {
				if(it==links.end()||it->first!=node) throw runtime_error("flow mismatch");
				paths[id].nodes.push_back(node);
				if(it->second>=0) arrivals[it->second].push_back(id);
				++it;
			}
		}
	}
}
// Establish the partial order from every simultaneous observation.
string groups(const vector<Graph::Path>& p,const Graph& g) {
	int n=p.size();
	vector<vector<int>> before(n,vector<int>(n));
	auto start=[&](int i){return g.r[p[i].nodes.front()].x;};
	auto end=[&](int i){return g.r[p[i].nodes.back()].x;};
	auto at=[&](int i,int x){return p[i].nodes[x-start(i)];};
	for(int i=0;i<n;++i) for(int j=0;j<i;++j) {
		for(int x=max(start(i),start(j));x<=min(end(i),end(j));++x) {
			if(at(i,x)<at(j,x)) before[i][j]=1;
			if(at(i,x)>at(j,x)) before[j][i]=1;
		}
	}
	vector<int> order,used(n);
	while(int(order.size())<n) {
		int next=-1;
		for(int i=0;i<n;++i) if(!used[i]) {
			bool first=true;
			for(int j=0;j<n;++j) if(!used[j]&&before[j][i]) first=false;
			if(!first) continue;
			if(next!=-1) return "null";
			next=i;
		}
		if(next<0) return "null";
		used[next]=1;order.push_back(next);
	}
	string out="[";
	for(int i=0;i<n;i+=5) {
		if(i) out+=",";
		out+="{\"paths\":[";
		for(int j=0;j<5;++j) out+=(j?",":"")+to_string(order[i+j]);
		out+="],\"contacts\":[";
		int a=order[i],b=order[i+4];
		bool comma=false;
		int lo=start(a),hi=end(a);
		for(int j=1;j<5;++j) {
			lo=max(lo,start(order[i+j]));
			hi=min(hi,end(order[i+j]));
		}
		for(int x=lo;x<=hi;++x) if(at(a,x)==at(b,x)) {
			int from=x;
			while(x<hi&&at(a,x+1)==at(b,x+1)) ++x;
			if(comma) out+=",";
			out+="["+to_string(from)+","+to_string(x)+"]";
			comma=true;
		}
		// Adjacent strands can meet at different cuts. Keep the entire witness.
		out+="],\"crossings\":[";
		comma=false;
		int from=lo,seen=0;
		for(int x=lo;x<=hi+1;++x) {
			int mask=0;
			if(x<=hi) for(int j=0;j<4;++j)
				if(at(order[i+j],x)==at(order[i+j+1],x)) mask|=1<<j;
			if(mask) {seen|=mask;continue;}
			if(seen==(1<<4)-1) {
				if(comma) out+=",";
				out+="["+to_string(from)+","+to_string(x-1)+"]";
				comma=true;
			}
			from=x+1;seen=0;
		}
		out+="]}";
	}
	return out+"]";
}
#ifndef INTEGRAL_TEST
int main(int argc,char** argv){
	if(argc!=3) return 2;
	int w=stoi(argv[1]),h=stoi(argv[2]);
	if(w<1||h<1||w>INT_MAX/h) return 2;
	vector<unsigned char> im(w*h);
	if(!cin.read((char*)im.data(),im.size())) return 2;
	int components=-1,holes=-1;
	long long high=-1;
	string result;
	for(bool flip:{false,true}){
		Graph g(w,h,im,flip);
		if(components>=0&&(components!=g.components||holes!=g.holes())) throw runtime_error("topology mismatch");
		components=g.components;holes=g.holes();
		Flow flow(g,true);
		long long total=0;
		auto p=staffHypothesis(flow,total);
		if(total==high) {
			result="{\"flip\":null,\"components\":"+to_string(components)+",\"holes\":"+to_string(holes)+",\"lines\":[],\"groups\":null}";
			continue;
		}
		if(total<high) continue;
		high=total;
		uncross(p,g);
		result="{\"flip\":"+to_string(flip)+",\"components\":"+to_string(g.components)+",\"holes\":"+to_string(g.holes())+",\"lines\":[";
		for(auto& a:p){
			if(&a!=&p.front()) result+=",";
			result+="["+to_string(g.r[a.nodes[0]].x);
			for(int i:a.nodes) result+=","+to_string(g.r[i].a)+","+to_string(g.r[i].b);
			result+="]";
		}
		auto fixed=flow.mandatory(g.r.size());
		result+="],\"mandatory\":[";
		for(auto& a:p) {
			if(&a!=&p.front()) result+=",";
			result+='"';
			for(int i:a.nodes) result+=fixed[i]?'1':'0';
			result+='"';
		}
		result+="],\"groups\":"+groups(p,g)+"}";
	}
	cout<<result;
}
#endif
