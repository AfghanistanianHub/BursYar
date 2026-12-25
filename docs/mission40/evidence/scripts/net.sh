. /tmp/env.sh; cd /tmp/m40/au
run(){ case $1 in base) R=/home/user/wt/base D=/tmp/dist-base;; pr198) R=/home/user/wt/pr D=/tmp/dist-pr;; pr200) R=/home/user/wt/p200 D=/tmp/dist-200;; m40) R=/home/user/BursYar D=/tmp/dist-m40b;; esac
AUDIT_ROOT=$R AUDIT_DIST=$D LABEL=$1 timeout 700 node net2.mjs $2 $3 > /tmp/m40/ev/net/$1-$2-$3.txt 2>&1; }
export -f run
for k in 5000 1500 600; do for t in jpg pdf; do for v in m40 pr200 base pr198; do echo $v $k $t; done; done; done | xargs -P 4 -L 1 bash -c 'run "$@"' _
echo done > /tmp/m40/ev/net/done
