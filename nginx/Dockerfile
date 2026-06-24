FROM nginx:1.25-alpine

# Hapus konfigurasi default bawaan Nginx
RUN rm /etc/nginx/conf.d/default.conf

# Salin konfigurasi kustom kita ke dalam container
COPY default.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
