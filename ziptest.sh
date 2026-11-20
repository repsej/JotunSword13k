#!/bin/bash

rm -rf tmp/
mkdir tmp/
cd tmp/
unzip ../dist/a.zip
http-server
