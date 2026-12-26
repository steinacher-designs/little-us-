#!/bin/sh
# Baut public/little-us.apk ohne Android Studio, nur mit quelloffenen Teilen aus Googles Maven-Ablage.
# Aufruf: SCHLUESSEL=/pfad/zum/schluessel.p12 PASSWORT_DATEI=/pfad/passwort.txt android/build.sh
# Der Schlüssel gehört NIE in dieses Repository. Ohne denselben Schlüssel lässt sich eine installierte App nicht aktualisieren.
set -e
D=$(cd "$(dirname "$0")" && pwd); W=${WERK:-$HOME/.cache/little-us-android}; mkdir -p "$W"; cd "$W"
G=https://dl.google.com/dl/android/maven2/com/android/tools; M=https://repo.maven.apache.org/maven2
[ -f aa.jar ] || curl -fo aa.jar $M/org/robolectric/android-all/15-robolectric-13954326/android-all-15-robolectric-13954326.jar
[ -f r8.jar ] || curl -fo r8.jar $G/r8/9.5.3/r8-9.5.3.jar
[ -f apksig.jar ] || curl -fo apksig.jar $G/build/apksig/9.5.3/apksig-9.5.3.jar
[ -f aapt2 ] || { curl -fo aapt2.jar $G/build/aapt2/9.5.3-16666295/aapt2-9.5.3-16666295-linux.jar; unzip -qo aapt2.jar aapt2; chmod +x aapt2; }
rm -rf out; mkdir -p out/cls out/dex out/tool
./aapt2 compile --dir "$D/res" -o out/res.zip
./aapt2 link -I aa.jar --manifest "$D/AndroidManifest.xml" -o out/base.apk out/res.zip
javac -nowarn -source 17 -target 17 -cp aa.jar -d out/cls "$D"/src/at/littleus/app/*.java
java -cp r8.jar com.android.tools.r8.D8 --release --min-api 26 --lib aa.jar --lib "$(java -XshowSettings:properties -version 2>&1 | sed -n "s/.*java.home = //p")" --output out/dex $(find out/cls -name '*.class')
javac -nowarn -cp apksig.jar -d out/tool "$D/Sign.java"
java -cp apksig.jar:out/tool Sign out/base.apk out/dex/classes.dex "$SCHLUESSEL" "$PASSWORT_DATEI" "$D/../public/little-us.apk"
