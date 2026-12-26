. /tmp/env.sh; cd /tmp/m40; mkdir -p ev/mx
job(){ # label pages cpu mem mode
 case $1 in base) R=/home/user/wt/base D=/tmp/dist-base;; pr198) R=/home/user/wt/pr D=/tmp/dist-pr;; pr200) R=/home/user/wt/p200 D=/tmp/dist-200;; m40) R=/home/user/BursYar D=/tmp/dist-m40;; esac
 o=ev/mx/$1-$2-$3-$4-$5.txt; [ -s $o ] && return; AUDIT_ROOT=$R AUDIT_DIST=$D timeout 900 node pages.mjs $1 $2 $3 $4 $5 > $o 2>&1; }
export -f job
{
for n in 1 5 19 50; do for m in 0 700 600 500; do for v in base pr198 pr200 m40; do echo $v $n 0 $m standard; done; done; done
for n in 19 50; do for m in 0 500; do for v in pr200 m40; do echo $v $n 0 $m high; done; done; done
for m in 500 400 350; do echo m40 19 0 $m low; echo m40 50 0 $m low; done
for m in 400; do echo m40 19 0 $m standard; echo m40 50 0 $m standard; done
for c in 50 25; do for v in base pr200 m40; do echo $v 19 $c 500 standard; done; echo m40 19 $c 500 low; done
} > jobs.txt
xargs -P 2 -L 1 bash -c 'job "$@"' _ < jobs.txt; echo ALLDONE > ev/mx/done
