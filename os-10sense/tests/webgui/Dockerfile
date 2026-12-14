FROM alpine:3
RUN apk add --no-cache lighttpd php83 php83-cgi php83-openssl openssl \
    && mkdir -p /usr/local/bin /usr/local/sbin \
    && ln -sf /usr/bin/php-cgi83 /usr/local/bin/php-cgi \
    && ln -sf /usr/bin/php83 /usr/local/bin/php \
    && ln -sf /usr/sbin/lighttpd /usr/local/sbin/lighttpd
